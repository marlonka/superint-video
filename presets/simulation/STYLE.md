# simulation: art direction

A tabletop experiment filmed while it runs. A round board of dark slate, ninety centimetres across, lies in a turned walnut rim on a dark table under one big softbox; a scale is printed round its edge, faint rings and a cross mark its middle. On it live a hundred or two small creatures of our own design: a long glossy enamel shell with a seam down its back, a short shield behind a graphite head, two feelers swept forward and six thin legs that step in two alternating threes. They have no eyes and no face. They are not characters, they are a population: each one follows a few simple rules (walk, turn away from the edge and from each other, find a grain and eat it, split in two when full, die when out of energy), and the pattern on the board comes from all of them at once. The colour of the enamel always means something: a kind, a trait, being ill or immune. Beside the board, in the plain type of a lab's readout, run the counts, a chart, a histogram, and every figure is the board's own at that instant. Generations pass and the board changes colour; an illness crosses a country printed on the slate; two kinds trade places as a chart is acted out. For evolution, game theory, epidemics, markets, crowds and traffic: anything where simple rules for many individuals add up to something no one planned.

This file is the look contract: palette, medium, light, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. The board must pass for a photograph of a real tabletop: creatures a few centimetres long with lacquered shells that mirror the softbox, legs that stand on the slate with a crisp contact shadow, grains that cast their own small shadows, a rim whose lacquer catches the light, the far side a little out of focus. The type beside it must pass for a well-set instrument panel: a few figures large, labels small, nothing decorative. Every colour on the board is named in the legend or the readout beside it, and every count on screen matches what the board shows at that moment. A frame fails if a creature has eyes, a mouth or a face, if creatures are round blobs or sprites in a flat top-down game, if a colour means nothing, if a figure beside the board could not be counted on it, if the board looks like a screen instead of an object, if anything recalls a known simulation channel's creatures, a map provider's look, or a real company in the data.

## Beside its neighbours

`microscope` looks into living matter through a lens and computes the optics; here the creatures are plainly made things on a board, and what matters is how many of them do what. `data-sculpture` turns figures into solids that stand still; here a figure is made of individuals that move, are born and die, and a chart is what they did. `brick-toy` shares the glossy plastic but builds its world piece by piece; nothing here is built, everything acts. `microgame` has a hero who obeys commands; here nobody is in control and the rules play themselves. `map-explainer` films the earth as a lit model; this style only prints a country's outline on the slate as a fence for the creatures. `pen-plotter` draws a result line by line; here the result happens in front of the viewer. Take `simulation` when the point is emergence: that a pattern, a balance or a change over generations comes out of simple rules.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#121417` | The dark room round the board; the film's background and the colour every exit fades to |
| `--board` | `#2c3137` | The slate board |
| `--chalk` | `#dcdcd2` | What is printed on the board: the scale, the rings, the centre cross, a country's outline, its grid and names |
| `--ink` | `#eef0ea` | What is said: titles, figures |
| `--soft` | `#8f979e` | Sub lines, labels, units, the value a figure started from |
| `--line` | `rgba(220, 222, 214, 0.26)` | Axes, rules, the rings round step numbers |
| `--accent` | `#ff6a3d` | The creatures' own enamel: the marked word, the first kind, the first series |
| `--cool` | `#6fa8f5` | A second kind; the healed |
| `--violet` | `#7d52ff` | The far end of a trait |
| `--ivory` | `#efe9dc` | The pale enamel: the middle of a trait, the healthy |
| `--font` | Geist | What is said |
| `--mono` | JetBrains Mono | Counts, times, labels, kickers |

The set is walnut (`#4e3b2d`, lacquered), a dark table (`#1c1e22`), graphite heads, bodies and legs (`#2e2b29`, `#38332f`) and pale oval grains (`#ecdcbc`). A block chooses what the enamel's colour says and sets the colours as props: one colour per kind (`color`, `color2`), a ramp for a trait (`low` through `mid` to `high`, orange through ivory to violet by default), or a health state (ivory healthy, `#ff5a36` ill, blue healed). The marked words in a block take its first creature colour, so the title and the board speak the same colour. At most three enamel colours on a board, and never a colour the legend does not name.

## The medium, and how the kit makes it

- **The renderer.** `kit/engine.js` and `kit/shaders.js` are this preset's own WebGL2 renderer, grown from pen-plotter's: instanced meshes in one softbox's light, a shadow found by searching for blockers first (crisp where a foot meets the slate, soft under a raised shell), room light taken away where things stand close together (from a height map seen from above), a 4x multisampled half-float frame, a focus blur, a little bloom and a slightly cool grade. Materials: matt slate with a faint cloud and its own printed rings, scale and cross (drawn as smooth lines in the shader, so they stay sharp in a close shot), lacquered walnut with turned rings, enamel with a clear coat that mirrors the softbox, a seam line and fine ribs, graphite, grain and the table's linoleum. A canvas can be printed on the board (`A.print`): it is sampled with mipmaps, so a country's outline stays clean from far and near.
- **The simulation.** `kit/sim.js`. `makeSim` runs a population step by step at 30 steps a second from a seed (mulberry32): every creature wanders, turns away from the edge it sees ahead and from its neighbours, stops now and then; rules switch on from given times: `eat` (walk to the nearest grain within reach of its senses, eat it, gain energy), `split` (a full creature splits, its child takes the parent's trait a little changed), `starve` (walking costs energy, more the faster it is; with none left it dies). Three ways to run a whole population sit on top: `census` (the number of each kind follows given series: births are splits, deaths are picked at random), `gens` (generations of a fixed length; at the end of each the worst die and the best split to refill the board, so the trait drifts toward an optimum) and `spread` (an illness: the ill infect who comes close, recover after a while and stay immune). The arena is a circle or any outline (`shape`, from rings of points), with a depth inside it so creatures steer away from the edge. Each step is written down once and kept; `at(t)` blends the two steps round `t`, `stats(t)` gives the counts, `food(t)` the grains, so every frame is a pure function of time and props and can be rendered in any order.
- **The board and the creatures.** `kit/arena.js` builds the set and the creature for a frame size, poses every creature from a step (its legs from the gait phase: one three swings forward lifted while the other pushes back), colours its enamel through the block's palette, and renders. A child springs out of its parent and settles; a dying creature greys, draws its legs in and shrinks away; an ill one glows faintly in its colour. `formatOf` gives the part of the frame the board fills (right in 16:9 and 1:1, below in 9:16) and `fit` a camera that frames it there; `close` looks at a point on the board, `mixCam` blends two cameras.
- **The stage.** `kit/stage.js` is what every block does round its board: it builds the arena per frame size and the block's world per props, films it with a slow turn, fades at `out`, and calls the block's `ui(t, stats)` to set the words and charts. `pullBack` is the opening move (close at one creature, following it, then back to the board); `follow` and `nearest` find and track a creature.
- **The words.** HTML over the canvas: `kit/theme.css` sets the column per frame shape, `kit/kit.js` the springs, word reveals, fitting and SVG helpers. The charts are SVG drawn every frame from the simulation's counts.
- **The map.** `kit/land.js` and `kit/atlas.js` hold country outlines from Natural Earth (1:50m) and their decoder; `place` projects one with the cosine of its middle latitude, scales it to the board and makes it the creatures' fence.

## Light, slate and lens

One large softbox hangs high above the board, ahead of the camera and to its left, slightly warm; a faint cool fill comes from the other side, and the room is dark. The slate stays a deep cool grey, never black, so a creature's shadow reads on it; the lacquered rim shows a long soft highlight. Each shell carries a small, sharp reflection of the softbox on its back and a soft shading round its sides; the legs and heads are matt. The reading shot looks down at 50 to 58 degrees and turns slowly round the board; the near and far rim go slightly out of focus. The opening shot is close, about 15 cm from one creature and 30 degrees up, with a shallow focus on it. A light vignette, almost no bloom, no flares, no fog.

## What lives on the board

- **The creatures.** About 3.4 cm long; the shell an elongated dome with a seam down its middle, the shield a shade darker than the shell, a rounded graphite head, two curved feelers, three legs a side, the hind pair the longest. They walk at 3 to 11 cm a second, bob slightly as they step, turn in smooth arcs and keep their distance from each other. A board holds between about twenty and three hundred.
- **The grains.** Pale ovals a few millimetres long that grow in where they fall and vanish when eaten. They are the only other thing on the board.
- **The print.** The board's own scale, rings and centre cross; in `place` a country in a soft grey fill with a chalk outline, a degree grid, its name in spaced capitals and a ringed starting point. Nothing else is printed: no arrows, no labels on creatures, no trails.
- **The figures.** The counts beside the board are counted on it (creatures alive per kind or state, grains, generation, the trait's mean). A chart the board acts out (`chart`) takes its series from the data and makes the board follow them; mark example data as such. A model is not data: an outbreak or a market shown here is a model and the note says so. No real company, product or brand in the data or on the board.

## Type

Two faces from the tool's library and nothing else. Titles and statements are Geist at weight 600, set tight with balanced lines; a word marked `*like this*` takes the block's creature colour. Sub lines and notes are Geist 400 in the soft grey. Kickers, labels, counts, units, the clock and axis ticks are JetBrains Mono: labels and kickers in spaced capitals, the kicker after a short pill in the creature colour, legend labels after a pill in the colour they name. Figures are JetBrains Mono 700 with tabular figures, so a count that changes every frame does not jitter; a figure's start value is shown in the soft grey before an arrow and the current one in the colour it has reached. Sizes are in vmin per frame shape (`SIZE` in `kit/kit.js`: a title up to 8.6 in 16:9, 10.4 in 9:16 and 5.8 in 1:1) and shrink to fit the column rather than run onto the board. Both faces cover Latin scripts; others fall back to the system's faces.

## Motion

The board is always alive: from the first frame the creatures walk, and they keep walking until the cut. Words come in one by one with a short spring rise, labels and readouts a beat later; nothing bounces, spins or slides in from the side. Counts follow the board frame by frame, a chart's line grows with the board it describes, and the bars of a histogram glide (averaged over the last 0.4 s). Every block's camera turns slowly round the board and comes a little closer (about half a degree a second); the title starts close at one creature and pulls back to the whole board between 0.6 and 2.8 s; the outro rises until it looks straight down. Time on the board runs at its natural pace; a long process is shortened by its rules (shorter generations, a faster spread), never by fast motion. `out` fades board and words to the room's dark in 0.7 s. No cuts inside a block, no shake, no zoom bursts.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: close at one creature among those foraging, the camera pulling back to the whole board; the title word by word, a sub line, a count and a running clock at the foot | `title`, `kicker`, `sub`, `unit`, `count`, `color`, `seed`, `out` |
| `blocks/statement.html` | One sentence beside a calm board of foraging creatures, the board cropped by the frame's edge | `text`, `kicker`, `note`, `count`, `color`, `seed`, `out` |
| `blocks/number.html` | A figure that counts up while a few creatures eat, split and fill the board; its unit, what it counts and a line of how they grew | `value`, `decimals`, `unit`, `label`, `kicker`, `start`, `grow`, `color`, `seed`, `out` |
| `blocks/chart.html` | One or two series over time acted out by one or two kinds on the board; lines with their heads and values, legend counts, a scale | `title`, `kicker`, `data`, `data2`, `name`, `name2`, `unit`, `note`, `step`, `color`, `color2`, `seed`, `out` |
| `blocks/steps.html` | Up to four rules switched on one after another (walk, eat, split, starve), each lit as it starts to act on the board; counts of creatures and grains | `title`, `kicker`, `steps`, `unit`, `unit2`, `step`, `count`, `color`, `seed`, `out` |
| `blocks/place.html` | An outbreak inside a country printed on the board from Natural Earth: it starts at a marked place, the ill infect who comes close and recover; counts of healthy, ill and healed, a stacked curve | `title`, `kicker`, `country`, `marker`, `at`, `healthy`, `ill`, `healed`, `note`, `count`, `rate`, `seed`, `out` |
| `blocks/evolve.html` | Signature: generations under selection; each creature's trait in its colour on a ramp, the worst die off and the best split, the board changes colour; a histogram of the trait, the mean's walk generation by generation, the generation and the mean from start to now | `title`, `kicker`, `generation`, `trait`, `lowLabel`, `highLabel`, `start`, `best`, `min`, `max`, `decimals`, `unit`, `generations`, `len`, `low`, `mid`, `high`, `color`, `seed`, `out` |
| `blocks/outro.html` | The end: the camera rises over the whole board until it looks straight down; the closing words with the marked word in colour, a sub line | `text`, `kicker`, `sub`, `count`, `color`, `seed`, `out` |

Give the title 6 s, a statement 6 to 8 s and the outro 8 s. `number` reaches its figure after `grow` seconds (8 by default); give it 2 s more. `chart` starts its line at 1 s and takes `step` seconds a point (1.4 by default: six points need 9 to 10 s). `steps` switches a rule on every `step` seconds from 0.7 s (2.6 by default: four rules need 11 to 13 s). `place` needs about 12 to 14 s for the wave to pass at `rate` 1; a higher `rate` spreads faster. `evolve` runs `generations` of `len` seconds (9 of 1.6 s by default: 14 to 15 s). Chart data is `label value; label value` with German or English numbers, up to ten points; steps are `Name: what it does | …`; a place is a country's German or English name, `marker` the starting place's name and `at` its "lon lat"; an empty kicker in `place` shows the country's name. `seed` gives another run of the same rules: change it if the first one does not tell the story well. To make a scene of your own, copy a block into `scenes/` and change its world: the simulation's options, the palette and what `ui` shows.

## Kit

| File | What it holds |
| --- | --- |
| `kit/stage.js` | `stage(canvas, build)`: the arena per frame size, the world per props, the slow turn, fade and actors; `pullBack`, `follow`, `nearest`, `mixCam` |
| `kit/sim.js` | `makeSim` (rules, `census`, `gens`, `spread`; `at`, `stats`, `food`), `circle`, `shape`, `rng`, `HZ`, `DT`, `F` |
| `kit/arena.js` | `makeArena` (`palette`, `print`, `marks`, `render`, `project`, `fit`, `close`, `camOf`), `formatOf`, `mixCam`, `toHex`, `R`, `RIM` |
| `kit/engine.js`, `kit/shaders.js` | The renderer (`Engine`, `STRIDE`) and its materials: slate with a print, walnut, enamel, graphite, grain, table |
| `kit/forms.js`, `kit/m.js` | Meshes (`Geo`, `lathe`, `ellipsoid`, `tube`); vectors, matrices, colour |
| `kit/land.js`, `kit/atlas.js` | Country outlines (Natural Earth 1:50m by way of world-atlas, ISC; licence in the head of `atlas.js`) and their decoder: `countries`, `find`, `nameOf`, `mainBox` |
| `kit/kit.js` | `fontsReady`, `clamp01`, `enter`, `between`, `rise`, `markup`, `splitWords`, `revealWords`, `setText`, `fitText`, `fit`, `SIZE`, `fmt` (German number format), `actorOf`, `el`, `bySize`; `interpolate`, `ease`, `spring` from the runtime |
| `kit/theme.css` | Tokens, the column per frame shape, kicker, readout, figure, chart and rules styles |

## Don't

- No eyes, mouths, faces or expressions on the creatures, no round blobs, no names over their heads: they are a population, not cast members.
- No colour on the board that the legend or readout does not name, and no more than three enamel colours at once.
- No figure beside the board that the board does not show; no invented precision (a model's count is a count, not a forecast).
- No trails, arrows, halos or particle effects; the creatures and grains are the only things that move on the board.
- No flat top-down game look, no sprites, no outlines round creatures; the board is always a lit object seen at an angle.
- No map tiles, satellite pictures, roads or the look of a web map; outlines only from the kit's Natural Earth data.
- No real company or brand in the data; no flags. A market is buyers and sellers we invent.
- No fast motion, cuts or shake inside a block: the simulation's own pace is the rhythm.

## Pitfalls

- The legs first sprouted from inside the shell and their upper joints showed through its top; the hips now sit low under the shell's rim and the legs are shorter and thinner (longer ones looked like spiders).
- The graphite legs caught white glints from the clear coat meant for the shells; graphite has no coat now.
- Turned flat discs (the board, the table) came out unlit: their profile ran the wrong way and the faces pointed down. A disc's profile runs from the outside in.
- A title fitted once kept its shrunken size as the largest it could be; `fit` now starts from the frame shape's size each time the text or shape changes.
- Chart labels set their colour as an SVG attribute, which the theme's `svg text` rule overrode; colours are set on the element's style.
- In 1:1 the column ran onto the board; the board now sits right and is cropped by the frame's edge, and the readouts are set smaller there.
- The first outbreak on a real outline either burned through the country at once or died out; it is tuned on the outline itself (the arena of a country is narrower than a circle) and the seed is chosen so the wave crosses the country.
- Creatures walked over the country's outline at its narrow parts; they now look further ahead and turn back sooner.
- A creature turning from ill to healed passed through a pink no legend names; the change of colour now takes a fifth of a second.
- The title's words appeared while the board was still sliding into place and touched its rim; the pull-back now ends as the last word comes in.

## Lineage

Inspired by the Blob Simulation style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
