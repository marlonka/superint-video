# pictogram: art direction

A film told in signs. Everything that is shown is a pictogram of the preset's own set: people walking, standing, pushing a pram or riding a bicycle; buses, trams and cars; houses, schools, the town hall; the sun, rain and trees; forms, letters, clocks and coins. The signs stand on the ground colour of a public sign, traffic blue by default (or white, yellow, green or night), and on a strict square grid whose corners are marked by small crosses. They are geometric, in one colour, cut free from one another by a thin gap, and they move with the music: they rise out of their slots on the beat, walkers put a foot down on every beat, buses stop on it. Amounts are never drawn as bars or pies but counted in rows of identical signs, one sign for a fixed amount and a cut sign for the rest, the way Isotype charts count. A heavy face drawn after road-sign lettering sets what is said, a mono face the keys and tags, and one signal colour marks what matters. For public services, cities and mobility, surveys and statistics, health, rules of everyday life and anything that should be understood without words in many languages.

This file is the look contract: palette, medium, signs, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Choose the signs as a set. In `kit/signs.js`, `draw()` and `drawIn()` cut windows before printing passengers in a bus or tram. At less than 90 px, `simple` defaults to true. Use `simple: true` for a moving row of small signs, `simple: false` for an enlarged vehicle. Match the same vehicle and direction across the cut. Preview knockouts against the chosen ground.

## The frame test

Pause any frame. It must pass for a panel of a public information system: a flat field of one ground colour, crosses on a regular grid, signs of one family standing on whole cells or on halves and quarters of them, words flush left in one heavy face. Every sign must read at a glance without its label: a person is a disc and a body with two legs, a bus has windows, a door and two wheels. Signs never overlap without the gap between them; they are never outlined, shaded, tilted or given a gradient. Every quantity is counted: the number of signs in a row says how much, and a key says how much one sign is. One colour signals; everything else is the sign colour or the ground's shade. A frame fails if a sign is drawn in another construction (a stroke icon, a 3D figure, a cartoon face), if two signs merge into a blob, if an amount is shown by making a sign bigger, if the grid is lost under clutter, or if it recalls a known pictogram set, a real transit operator, a real road sign of a particular country with its lettering, or a vendor's emoji.

## Beside its neighbours

`swiss-motion` is typography on a grid with one red; here the grid carries signs, and the words are short and beside them. `bauhaus-shapes` builds people and machines from circle, square and triangle in three primaries; here the signs are pictograms of one stencil-cut family on the colours of public signs, and they count. `silhouette-rhythm` cuts black figures against bright fields on the beat; here the figures are signs that stay on a grid and are counted, and the colour field is the ground of a sign. `flat-explainer` draws rich flat illustrations of the real subject; here nothing is illustrated beyond its sign, and a city and its figures are told in signs alone. Take `pictogram` when the subject is people and their everyday world counted: how many take the bus, how a form becomes a decision, what a street holds, what a hundred people would look like.

## Palette

Every block takes `ground` (blau, weiss, gelb, gruen or nacht, or blue, white, yellow, green, night); each ground sets the same roles in `kit/theme.css` and the canvases read them through `colors()` in `kit/grid.js`.

| Token | blau (default) | Role |
| --- | --- | --- |
| `--ground` | `#0e4a86` | The sign's face, the film's background and the colour exits wipe to |
| `--deep` | `#0a3b6d` | The ground's shade: plates not reached yet, the road, empty slots |
| `--tick` | `#3d76b2` | The crosses at the grid's corners |
| `--sign` | `#f5f3ec` | Signs and what is said |
| `--soft` | `#a9c4e2` | Sub lines, labels, units, notes |
| `--signal` | `#ffc21a` | The one thing that matters: the marked word, the counted sign, the step reached, the bus |
| `--muted` | `#4f82ba` | Signs in the background: buildings of a street, signs not counted yet, the sign wall |
| `--plate` / `--on` | `#f5f3ec` / `#0e4a86` | A sign plate and the pictogram on it |
| `--ink` | `#15181d` | Type and signs on the signal colour |
| `--c1` … `--c5` | `#ffc21a` `#f5f3ec` `#7fb3ea` `#3fcf8e` `#ff7d5e` | Groups, in order (chart with `colors: groups`, the hundred) |
| `--red`, `--pole` | `#e3261c`, `#8fa3b8` | The rim of warning and prohibition signs; sign poles |
| `--font`, `--mono` | Overpass, Overpass Mono | What is said; kickers, keys, counts |

The other grounds: weiss `#f3f1ea` with black signs and the signal in traffic blue; gelb `#ffc21a` with black signs and a red signal; gruen `#0b7448` and nacht `#101722` with white signs and the yellow signal (on nacht the plate turns yellow). Keep one ground through a film unless a chapter changes it on purpose. One signal colour per frame; groups only where a block counts groups, at most five, and every group colour named in a legend or a row label.

## The medium, and how the kit makes it

- **The set.** `kit/signs.js` is the preset's own pictogram set, drawn on Canvas 2D from one construction: a box 24 units high with its ground line at 0, built from discs, rings, round-capped lines, rounded boxes and rounded polygons in one colour. `part` cuts a shape free of what lies under it by a knockout gap of one unit (a 24th of the sign's height) before it fills it, `join` fills without the gap, `hole` erases windows, doors and hubs. The gaps and holes are erased to the canvas below, or painted in `cut` where a sign lies on a plate on the same canvas. People are front figures (person, woman, child, elder with a cane, worker with a helmet, wave) or profiles that walk (walk, run, shopper with a bag, stand), seated, in a wheelchair, pushing a pram or riding a bicycle (cyclist); then vehicles (bike, bus, tram, train, metro, car, truck, ship, plane), buildings (house, flats, tower, school, hospital, townhall, library, factory, shop), the street (stop, bench, lamp), nature and weather (sun, cloud, rain, snow, storm, wind, tree, fir, water, drop, leaf, mountain) and things (letter, form, key, clock, money, bag, suitcase, phone, bin, bulb, plug, bolt, heart, book, cup, bed, pin, ticket, calendar, arrow, yes, no). Names are English with German aliases (`Haus`, `Rathaus`, `Haltestelle`, `Fahrrad`, `Formular`, `Termin` …); `has(name)` says whether one exists.
- **Signs that move.** A sign that gets the clip time and the beat moves with it: a walker puts a foot down on every beat (with gait `beat` it holds each stride and changes legs in the first quarter of the beat, like the figure of a crossing light; with `smooth` it walks through, for figures that travel), a cyclist pushes a pedal on every beat, a clock's hand jumps on the beat, the sun's rays turn a notch, rain and snow fall one drop length per beat, the factory smokes.
- **The grid and the ground.** `kit/grid.js`: one cell is a ninth of the frame's short side (120 px at 1080), so 16:9 is 16 x 9 cells, 9:16 is 9 x 16 and 1:1 is 9 x 9; `ticks` draws the crosses and brings them in along the diagonal; `plate` a sign plate; `face` the face of a road sign in four shapes (rund: a blue disc with a white rim; eckig: a white plate; warn: a triangle with a red rim; verbot: a white disc with a red rim, `bar` its red bar).
- **Counting.** `kit/rows.js`: `slots` lays out n signs (the last one a part) in rows, `drawSlots` lets each rise out of its own slot at its own time, cut on its right side for a part, and `block` picks rows of ten or five (so they can be counted at a glance) as large as a box allows.
- **The stage.** `kit/stage.js` is what every block does around its signs: it sizes two canvases (`#bg` for the ground, the crosses and plates; `#fg` for the signs, whose gaps erase to `#bg`), sets the frame shape and the ground on the body, builds the block again when the frame or a prop changes, draws the ground and the grid, calls the block's words and signs, and at `out` wipes the frame clear from the left, one column at a time.
- **The words.** HTML over the canvases: `kit/theme.css` sets kicker, title, line, head, sub, meta, key, figure, labels and values in cells; `kit/kit.js` the beat, the masked rise of words and lines, fitting and the data helpers.

## How the signs are built

One stroke family: legs 2.6 units wide, arms 2.2, a head a disc of 2.7 units' radius set off the body by the gap; rounded ends and rounded corners everywhere, no sharp joint and no hairline. Signs face right unless they walk left (`flip`). Things that are far (the far leg, the far arm, the back of a group) take `tone`, a lighter shade of the sign colour; lights, the sun and bulbs take `accent`. A sign is as large as its slot, never larger to say more: a larger amount is more signs. On a plate the sign takes the plate's ink colour and is centred on its picture, not its box (`drawIn`). Buildings and trees of a street stand in the ground's shade behind the people, who are in the sign colour; the bus is in the signal colour.

## Type

Overpass, a face drawn after the lettering of road signs (SIL OFL, in `kit/fonts/`), sets everything that is said: titles at 850, lines and headlines at 800, figures at 900 with tabular numerals, labels at 700 to 800. Overpass Mono 600 sets kickers (spaced capitals on a small signal-coloured tag, like the line badge on a stop), keys (`<sign> = 5 %`), step numbers and the plate's small line. A word marked `*like this*` takes the signal colour. Sizes are in cells (`SIZE` in `kit/kit.js`: title 1, line 0.72, lead 0.56, head 0.4, figure 2) and shrink to fit their column; a block's headline (`fitHead`) is a lead in 16:9, a line in 9:16 and in 1:1 a lead on one line or two heads. Flush left, balanced lines, never centred except on a plate. Both faces cover Latin scripts with their extended range; others fall back to the system's faces.

## Motion

Everything happens on the beat of `bpm` (120 by default, the tempo of the music prompt; set every clip's `bpm` to the music if it changes). The grid's crosses come in along the diagonal in the first beat. Signs rise out of their slots, masked at the ground line, in half a beat with a short snap past their place and back; a row of signs fills one sign per sixteenth of the beat and its figure counts with each sign that lands. Words rise out of their lines one line per half beat. Plates and sign faces turn to face us on their poles (a turn about the vertical axis). Walkers step on every beat; a figure that travels steps forward on the beat. The bus brakes into its stop and comes to rest exactly on a beat. Group changes and lights land on whole beats. `out` wipes the frame clear column by column on the beat's sixteenths. No fades, no blur, no camera moves, no spinning or tilted signs, nothing that drifts between beats except walkers, wheels and traffic.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: kicker, title and sub line on the left; a white sign plate rises on beat 1 with the hero sign and its label; a frieze of the film's signs fills from beat 2.5 and moves on a cell every second beat | `title`, `kicker`, `sub`, `sign`, `label`, `signs`, `ground`, `bpm`, `out` |
| `blocks/statement.html` | One sentence beside a road sign on its pole: the pole rises, the face turns to us, its pictogram rises into it and acts; a small plate under it with a time or a word | `text`, `kicker`, `note`, `sign`, `shape` (rund, eckig, warn, verbot), `plaque`, `ground`, `bpm`, `out` |
| `blocks/number.html` | One figure counted in signs: rows of ten or five, one sign for `per` (by default the least that keeps it to 40 signs), the figure clicking on with each; with `total`, empty signs for the rest | `value`, `decimals`, `unit`, `label`, `kicker`, `sign`, `per`, `keyunit`, `total`, `color`, `ground`, `bpm`, `out` |
| `blocks/chart.html` | Up to six things compared in rows of their signs, Isotype fashion, one sign for the same amount in every row (at most 20 in the longest), values counting along; the first row (or `mark`) in the signal colour, or a colour per row | `title`, `kicker`, `data`, `signs`, `unit`, `decimals`, `per`, `keytext`, `mark`, `colors`, `ground`, `bpm`, `out` |
| `blocks/steps.html` | Two to five steps of a process as sign plates on a route; in 16:9 a walker (or `walker`: wheelchair, cyclist …) comes in from the left, walks into each plate and out again, and the plate it is in takes the signal colour; in 9:16 and 1:1 the plates go down the left edge and a signal dot travels | `title`, `kicker`, `steps`, `signs`, `walker`, `beats`, `ground`, `bpm`, `out` |
| `blocks/place.html` | A place seen from the side: its buildings, trees and lamps rise along the pavement in the ground's shade, people walk, cars and bicycles pass on the far lane, the bus stops at its stop on beat 8 and the one waiting gets on; a name plate on a pole and a weather sign in the sky | `title`, `kicker`, `name`, `line`, `buildings`, `people`, `traffic`, `weather`, `ground`, `bpm`, `out` |
| `blocks/hundred.html` | Signature: a hundred people stand for the whole. They arrive row by row; each group lights up in its colour where its people stand in the mixed crowd, one group a beat, with its value in the legend; then the crowd sorts itself, walking along the rows and stepping into blocks of their own | `title`, `kicker`, `data`, `unit`, `decimals`, `rest`, `sign`, `ground`, `bpm`, `out` |
| `blocks/outro.html` | The end: the film's cast as a wall of signs on every other cell, rising in along the diagonal; a wave runs through it on beat 4, each sign jumping and lighting as it passes; the last line in a clearing | `text`, `line`, `signs`, `ground`, `bpm`, `out` |

At 120 BPM a beat is half a second. Give the title 5 to 6 s, a statement 6 to 8 s and the outro 6 to 8 s. `number` counts from 0.75 s, one sign per sixteenth of the beat (twice and four times as fast past 32 and 64 signs); give it 6 to 8 s. `chart` grows its rows from 1 s; give it 7 to 8 s. `steps` reaches step i on beat 3 + i x `beats` (8 by default: 1.5, 5.5, 9.5, 13.5 s for four steps); give it 2 s more than the last step, or lower `beats` to fit the narration. `place` has its street standing by 2 s, the bus at the stop on beat 8 and gone after beat 12; give it 8 to 10 s. `hundred` lights group g on beat 5 + g and sorts after the last; with four groups it stands sorted by 6.3 s; give it 8 to 9 s. Data is `Name: value | Name: value`; steps are `Name: line | …`; signs are names from the set, comma-separated, in the order of the rows or steps. The hundred's values are out of a hundred (they are scaled down if they sum to more; `rest` names what is left). To make a scene of your own, copy a block into `scenes/` and change what it draws with `draw`, `drawIn` and `drawSlots`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/signs.js` | The set: `draw(ctx, name, x, y, size, o)` (o: `color`, `tone`, `accent`, `cut`, `t`, `beat`, `phase`, `gait`, `flip`, `dir`, `bays`), `drawIn` (centred on the picture), `widthOf`, `bounds`, `has`, `signOf`, `NAMES`, `ALIAS`, `GAP` |
| `kit/grid.js` | `gridOf` (cells, offsets, frame shape), `ticks`, `plate`, `groundOf`, `colors`, `colorOf`, `shapeOf`, `face`, `bar` |
| `kit/rows.js` | `slots`, `drawSlots`, `block`: signs counted in rows |
| `kit/stage.js` | `stage(build)`: canvases, ground, grid, rebuild per frame and props, words before signs, the exit wipe and the actors |
| `kit/kit.js` | `fontsReady`, `clamp01`, `smooth`, `snap`, `beats` (`B`, `hit`, `ease`, `held`), `lift`, `markup`, `splitWords`, `linesOf`, `liftLines`, `setText`, `fitText`, `SIZE`, `fit`, `fitHead`, `pairs`, `list`, `fmt` (German number format), `actorOf`; `interpolate`, `ease`, `spring` from the runtime |
| `kit/theme.css` | The grounds' tokens, the fonts, kicker, title, line, head, sub, meta, key, figure, labels and values |
| `kit/fonts/` | Overpass (variable) and Overpass Mono SemiBold, latin and latin-ext, WOFF2, with `OFL.txt` |

## Don't

- No sign from another set: never the signs of a known Olympic games, the original Isotype signs, a national transport symbol set, a transit operator's signs or any vendor's emoji; draw new signs in the kit's construction.
- No outlines, shadows, gradients, perspective or 3D on a sign; no faces, hands with fingers or clothes beyond the skirt, cane, helmet and bag of the set.
- No sign made bigger to show more; no bars, pies or lines where signs can be counted; no row without its key.
- No more than one signal colour and five group colours in a frame; never a red cross on white; no real road sign of a particular country with its lettering or numbers.
- No real company, product, brand or transit operator in the data, on a plate or on a vehicle.
- No fades, blur, camera moves, tilts or spins; nothing lands off the beat.
- No more than eight walkers in a street, six rows in a chart, five steps or five groups.

## Pitfalls

- The first front figure looked robotic with square notched shoulders; the torso is one rounded box with round shoulders and angled arms.
- Knockout gaps between arms and body left slivers and a cape on the walker; the far limbs and arms are joined to the body, the head alone is cut free.
- A walker caught mid-swing on the beat looked awkward; strides fall on whole beats and the figure changes legs in the first quarter of the beat.
- A group of three busy figures read as a blob; the figures behind have no arms.
- Plates centred the sign's box, not its picture, so low signs (cars, bikes) sat low; `drawIn` centres the picture from each sign's measured bounds.
- The widths used to space rows were guessed, and buses touched in a row; widths and bounds are measured from the drawn signs.
- A chart that cut its longest row misreported the data; the amount per sign is chosen so every row fits, and a part per sign is shown with decimals.
- In 9:16 and 1:1 the chart's signs sat nearer the next label than their own; they hang right under their label line.
- In 1:1 the statement's sentence ran into the sign; the sentence spans the top and the sign stands below it.
- A key drawn before its words were laid out stood at the top left corner; the stage lays out the words first.
- The plate under a sign vanished on the white ground; it has a dark rim.
- In the hundred the values in the legend took the soft colour: a field named `rest` from the data reader was taken for the rest group.

## Lineage

Inspired by the Pictogram Motion style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
