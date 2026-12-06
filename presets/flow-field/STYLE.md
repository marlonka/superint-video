# flow-field: art direction

A film printed as a plate from an atlas of moving air and water. Every frame is a solved field: a stream, an eddy, a storm, a jet, a river or the wake behind a pier, summed and solved on a grid, and drawn as hundreds of fine streamlines in ink on cotton paper, each one following the field exactly, none crossing another, each tapering out at both ends. Calm flow is printed in blue-black ink; only where the flow is strong does the line take colour from one warm ramp, through slate and ochre to vermilion, and grow a little heavier. Thin strokes run along the lines at the local speed, so a gust visibly outruns the calm air beside it. Titles and figures stand in the stream like islands: the flow parts round them and closes behind. The data are the field: a value is the speed in a gust's core, the widths of a river decide where it races, shares are the arms of a delta, a body's width and the current's speed set the eddies behind it and the figures printed beside them. A night sheet prints the same field as light on a deep blue-black ground, cool where it is calm and gold where it is fast. For weather, climate, oceans and rivers, aerodynamics and engineering, traffic and migration, and any explainer whose subject moves or flows.

This file is the look contract: palette, medium, line, places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for an engraved plate of a flow, printed: warm cotton paper with a faint cloud and fibre in it, a ruled neatline with ticks round the sheet, and inside it a field of continuous lines at an even spacing that bend, part, converge and spiral as one body of fluid. Where lines converge (a storm's inflow, a gorge) they thin out rather than clot into black; where the field is calm they are fine and dark; where it is fast they are warm and a little heavier, and the warm part is a minority of the sheet. Type stands in clear water with the flow bending round it at a distance, never threading between its words. Charts, maps and readings are printed in the same ink: coasts with hachures and depth lines, cartouches with a double rule, leaders in hairline. Everything reads across a room at 1080p, umlauts included. A frame fails if lines cross or end abruptly mid-sheet, if it shows dots, particles, arrows or comet trails in place of lines, if the whole sheet is one hot colour, if the colours run through a rainbow, if lines glow like tubes on paper, if a line runs through a letter, or if the place drawn is a real coast or the look of a known web map or live wind map.

## Beside its neighbours

`pointillism` builds a picture out of dots of pure colour that the eye mixes, a painter's light on a landscape; here there are no dots, every mark is a line that belongs to a field, and the colour means speed. `neon-tubes` bends a few glass tubes of glowing gas into signs and words; here there are hundreds of hairlines at once, printed, and even the night sheet is a plate of light rather than a sign. `oscilloscope` draws a single bright trace of a signal against a graticule; here the subject is space rather than time, a whole field seen from above. Take `flow-field` when the story is about movement through space (wind, currents, flows, crowds, shares that divide), `pointillism` for light and atmosphere, `neon-tubes` for nightlife and signage, `oscilloscope` for sound, signals and measurement.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#efe7d4` | Cotton paper: the film's background and the ground of every chart |
| `--ink` | `#1d2733` | Calm lines, coasts, type, rules |
| `--slate` | `#4d6a78` | The second rank of the ramp; names of water; the second arm of a chart |
| `--ochre` | `#a8792f` | The middle of the ramp: a strong breeze, a quickening river |
| `--red` | `#b8371f` | Vermilion: the strongest band, the marked word, the marked arm, a bead |
| `--rule` | `#26303c` | Neatline, leaders, ticks |
| `--night` | `#070c17` | The night sheet's ground (with a blue gradient `#050913` → `#0b1525`) |
| `--light` | `#e6edf3` | Type on the night sheet |
| `--cyan` | `#8fd6d6` | Calm light at night |
| `--gold` | `#f4c56c` | The marked word and the strongest band at night |
| `--accent` | `var(--red)`, gold at night | The marked word |
| `--font` | Spectral | Titles, statements, names, notes |
| `--mono` | JetBrains Mono | Kickers, readings, scales |

The lines take their colour from one ramp by speed (`RAMPS` in `kit/flow.js`): on paper `#25313e` (calm) → `#2a3a4b` → `#3d5f6e` → `#8a7440` → `#a8792f` → `#c25f28` → `#b8301c` (40 and over); at night `#1f3d58` → `#2b6582` → `#3f9fb0` → `#8ccfc8` → `#e7d79a` → `#f6b867` → `#ff8a5c`. A scale that means something (wind grades, limits) is printed in bands (`ramp(…, { stepped: true })`) and shown in a legend. The chart inks (`INKS` in `kit/chart.js`) add a land wash `#e2d3b2`, relief `#6b5a3e` and water lines `#4d6a78`. One sheet, one ramp; nothing else takes colour.

## The medium, and how the kit makes it

- **The field.** `kit/field.js` sums parts into a stream function and a potential and solves them on a grid of about half a vmin: `flow(angle, speed)` a steady stream, `vortex` an eddy with a smooth core, `ring` the wall of fast air round a storm's calm eye, `sink` inflow (a negative speed is an outflow), `drift` curl noise that shakes the lines without piling them up, `channel` a jet along a path, `river` a river that carries the same water everywhere so it races where it narrows. Because the flow comes from a stream function it never piles up or thins out by itself; lines stay evenly spread unless the field really converges.
- **Islands.** `obstacles(G, draw)` paints anything (type through `typeMask`, a pier through `shapes`) into a mask, measures the exact distance to it and bends the stream function so its edge is a streamline: the flow parts round the island over `margin` and keeps `halo` clear of it. `one` makes a group of words one island so nothing squeezes between them; `soft` rounds its outline; `hold` lets an island land in the stream as the type rises in and lift out again at the exit. Lines are coloured by the speed the field would have without islands, so a detour round a title never paints it hot.
- **Lines.** `streams()` traces every line from a fixed jittered seed both ways with midpoint steps of equal length, so lines are equally long whatever the speed, and records the travel time along them for the running strokes. `crowding()` thins lines where they converge. `bundle()` makes lines that are drawn rather than solved (a chart's arms) in the same shape.
- **The sheet.** `kit/ink.js` draws every line as an anti-aliased ribbon whose width and alpha vary along it, in WebGL2 into a half-float buffer. On paper the buffer holds ink density and the frame is paper × chart × e^(−density), so crossing ink darkens as real ink does; at night it holds light, with a bloom and a tone map. The paper is procedural (cloud, fibres and tooth fixed to the sheet), the night ground a soft gradient, both with a vignette and a dither. `S.chart()` takes a Canvas2D drawing in world pixels (coasts, sections, neatlines) printed under the lines once per layout.
- **The printed world.** `kit/chart.js` invents coasts from seeded noise (`coast`), contours them with marching squares and prints them as an engraved chart (`printLand`: a wash, relief contours, hachures down steep slopes, a firm coast line, a fine water line and shallow water), with `neatline`, `compass`, `scalebar`, hatched `section`s and plan `shapes` (pier, column, tower, wing).

## Line, colour and light

- Lines are hairlines: half width from about 0.4 px (calm) to 1.2 px (strong) at 1080p, tapering to nothing at both ends, blue-black where calm. The spacing between neighbours stays about 3.5 vmin at their seeds; nothing is hatched solid except where the field truly squeezes (a gorge), and there crowding keeps it from going black.
- Colour is speed, and speed is the story: keep the strong part to a minority of the sheet (an eyewall, a jet's core, a storm's ring), so it reads against the calm. Bands of a stepped scale are hard-edged and match the legend exactly.
- Strokes run along the lines downstream at the local speed: barely moving and faint in calm air, flying in a jet. At night they brighten the line toward warm white.
- Light at night comes only from the lines: a soft bloom round the strong ones, a dim blue ground, type in pale light with a faint glow, the marked word gold.
- The sheet is seen from straight above, flat; there is no perspective, no camera move, no depth.

## Places, bodies and things

Everything on a sheet is a flow seen from above: open air, a coast under a storm, a river from its source to the sea, a delta, the current past a bridge pier. Coasts and seas are invented from a seed (`seed` prop: any word gives another coast) and printed as an engraved chart with invented names (Varnholm, Kap Sende, Graue See); lows are marked with a `T` in the accent, as on a German weather chart; tracks carry beads with their times. Bodies in a stream are drawn in plan and hatched as cut sections: a pier with a cutwater, a round column, a square tower, a wing section. Nothing is a real coastline, a map provider's tiles or imagery, a virtual globe, or the look of a known live wind map (no particle comets on a dark globe); no real company or brand appears in the data.

## Type

- Spectral (SIL OFL, bundled in `kit/fonts/` with its licence), roman and italic, weight 400, for titles (up to 11–12 vmin), statements (6.5–7.5 vmin), names, figures (up to 26 vmin), notes and step texts (2.3–3.6 vmin). The marked word (`*word*`) is italic in vermilion (gold at night).
- JetBrains Mono (from the tool's font library) in spaced capitals for kickers and legend heads (1.4–1.9 vmin), and in bold for readings and scale values.
- Printed type multiplies into the paper; labels on a chart sit in a halo of paper (or of the night ground) so lines stop short of them, as on an engraved map.
- Type is an island in the stream: give every title, statement and figure to `typeMask` and `obstacles` with `one: true`, and let the flow part round it.
- German numbers go through `toLocaleString('de-DE')`; units in mono.

## Motion

- The first frame is already a picture: lines start half grown (`from`) and finish growing out of their seeds within the first second, in a sweep across the sheet (upstream first, or outward from an eye).
- The field lives: an eddy wanders a vmin, the drift turns slowly, a storm moves along its track, the eddies of a street ride downstream; strokes run along every line at its own speed.
- Type lands in the stream: its words rise in one by one while its island firms up (`hold` from 0 to 1), so the lines visibly part round it; at the exit the island lifts, the lines close over its place and draw back into their seeds.
- A value moves the field: a counted figure drives the jet it names, a river's water front comes down from the source with a float ahead of it and reaches each station as its text appears, a chart's arms fill as their water arrives.
- With `out` set, type fades and the lines draw back from `out` on (about 0.7 s); with `out` 0 everything holds to the cut.
- Every frame is computed from `time` alone: no CSS animation, no randomness at render time, no state carried from one frame to the next beyond caches of what does not move.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a steady stream crosses the sheet and a storm-like eddy spirals beside the title, its ring in the warm ramp; the title lands and the flow parts round it | `kicker`, `title`, `note`, `night`, `out` |
| `blocks/statement.html` | One sentence in the calm eye of a storm: the eyewall turns round it in the warm ramp (fastest over its flat sides), calm ink beyond | `kicker`, `text`, `spin`, `night`, `out` |
| `blocks/number.html` | A figure that is a gust: a jet crosses the calm sheet and its core runs at the counted value, filling band by band from its edges as the count passes each grade; the legend's row inks in with it | `kicker`, `value`, `decimals`, `unit`, `label`, `bands`, `legend`, `night`, `out` |
| `blocks/steps.html` | Three or four stations down one river that carries the same water all the way: its width at each station (a prop) sets how fast it runs there, so it races hot through a gorge and spreads slow and dark in a valley; a float leads the water down and each station's text appears as it passes | `kicker`, `caption`, `step1`–`step4` ("Name: what happens"), `widths`, `night`, `out` |
| `blocks/chart.html` | Up to six shares as a stream that divides: each arm as thick as its share and carrying as many lines; the marked arm is warm all the way back into the trunk | `kicker`, `caption`, `values`, `labels`, `unit`, `decimals`, `highlight`, `night`, `out` |
| `blocks/place.html` | A place under the weather: an invented coast printed as an engraved chart, a low coming in along its track with its times, the wind slowing and backing over land, pinned places, a compass and the name in a cartouche | `kicker`, `name`, `detail`, `water`, `places`, `track`, `seed`, `night`, `out` |
| `blocks/wake.html` | Signature: a vortex street behind a body in a current (pier, column, tower or wing), computed from its width and the current's speed, with the period, the spacing and the body printed beside it; across a wide sheet, down a tall one | `kicker`, `caption`, `shape`, `size`, `speed`, `night`, `out` |
| `blocks/outro.html` | The end: the field opens stirred by two eddies and settles over three seconds into calm, nearly parallel ink round the closing line | `kicker`, `line`, `sign`, `night`, `out` |

Give a block 5–7 s (steps: 1 s plus about 1.2 s a station). Every block has the night sheet as a switch; keep one sheet per film, or switch once on purpose (a night section). Copy a block into `scenes/` and change it freely: a new scene takes a stage, an island of its type, a list of parts, and draws the lines.

## Kit

| File | What it holds |
| --- | --- |
| `kit/field.js` | Noise (`noise3`, `fbm`), parts (`flow`, `vortex`, `ring`, `sink`, `drift`, `channel`, `river`), paths (`spline`, `along`, `nearest`, `signedDistance`), `grid` (`solve`, `at`), `obstacles`, `seeds`, `streams`, `crowding`, `nodes`, `sampleArr`, `erf` |
| `kit/ink.js` | `sheet()`: the WebGL2 sheet (ribbons, `lines`, `dot`, `strip`, `chart`, `camera`, `end`), `LOOKS` for paper and night, `ramp`, `lin` |
| `kit/chart.js` | `INKS`, `coast`, `contour`, `soften`, `printLand`, `neatline`, `compass`, `scalebar`, `section`, `shapes`, `hexRgb` |
| `kit/flow.js` | What every block shares: `RAMPS`, `stage`, `typeMask`, `growth`, `pulseAt`, `lineStyle`, `bundle`, `place`, `show`, `setText`, `revealIn`, `inFrame`, `sheetClass`, `box` |
| `kit/kit.js` | `fontsReady` (Spectral and JetBrains Mono), `splitWords`, `fitText` |
| `kit/theme.css` | Spectral faces, tokens, `.print`, `.display`, `.cap`, `.water`, `.landname`, `.reading`, `.note`, `.cartouche`, `.pin` |

A new scene: `const St = stage(canvas, context, { night })`; type placed once per layout; `const O = obstacles(St.G, typeMask([el]), { margin: 8 * u, halo: 1.2 * u, key, one: true, soft: 2.4 * u })`; every frame `St.G.solve(time, [flow(…), vortex(…), drift({ …, time })], { obstacles: O, hold })`, `const L = streams(St.G, St.seeds('name'), { steps: 36, step: 0.52 * u, O })`, then `St.S.chart(…)`, `St.S.camera(W / 2, H / 2, 1, 0).begin()`, `St.S.lines(L, lineStyle(St, L, { grow, pulse: pulseAt(time), mask }))`, `St.S.end(time)` and return `{ actors }`.

## Don't

- No particles, dots, arrows, comet trails or a globe: whole lines only, printed on a flat sheet.
- No lines through type, cartouches or readings; give type to the field as an island, mask lines short of labels.
- No colour without speed: no rainbow ramps, no colouring by direction, no second accent; the warm part stays a minority of the sheet.
- No field that is only noise: every sheet has a subject (a stream, an eddy, a jet, a river, a body) and drift only stirs it.
- No glow on paper, no drop shadows, no 3D, no camera moves.
- No real coastlines, map tiles, satellite imagery or a known web map's or live wind map's look; no real company or brand in the data; invented places only.

## Pitfalls

- The inflow of a storm near an island showed radial red scratches: masking the potential by the island's ramp added a false push along the ramp. The inflow's velocity is now scaled by the ramp instead.
- The flow squeezed between the words of a title and between its lines, leaving red hairlines round glyphs and little closed loops in the pockets. Words of a line are one band, the gaps between lines are filled, the group is one island (`one: true`), and the margin is wide.
- A band of vermilion hugged every title because the detour round it is fast. Lines are coloured by the speed the field would have without the island; only their path follows the obstacle.
- An eddy drawn as a vortex alone looked like a target of rings; a sink makes it spiral with an eye.
- At frame 0 an empty hole in the shape of the text stood in the field before the words came in. Islands now land (`hold`), and the lines inside them fade as they part.
- The island's outline was stepped like the grid; it is blurred and thresholded (`soft`).
- The statement's eye first used a vortex as wide as the sentence: its broad profile painted the whole sheet hot. The eyewall is now a `ring` with a narrow band of speed, calm inside and out.
- Calm air drawn with drift as strong as its stream closed into loops and read as contour lines; the stream is now stronger than the drift and the drift's eddies wider.
- At night the running strokes lit up calm air as brightly as storms and covered the sheet in white dashes; they now fade with the speed (`by`).
- The river's colours stayed calm because its speeds were too low for the ramp; the widest station now runs at 6 and the narrowest up to about 37, and the gorge shows its heat.
- The place block's island was a perfect disc with hachures, like a coin; the extra isles went. Place names were lost among the lines; labels sit in a halo of paper.
- The wake's readings ran into each other in 9:16, where the street had room for one eddy; in a tall frame the current now flows down the sheet and the readings wrap.

## Lineage

Inspired by the Flow-field Wind Lines style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
