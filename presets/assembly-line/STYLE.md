# assembly-line: art direction

A production line of our own design, drawn flat from the side in a light factory hall: friendly machines with thick ink outlines stand in a row along one conveyor, each with its numbered sign, its stack light and a blue panel with a counter and a stop button, and the thing being made rides the belt from station to station and changes at every one, from flour to a boxed loaf, from an empty jar to a labelled one in its carton, from a sheet of steel to a painted housing. Whatever moves is signal yellow: the kneading hook, the press ram, the blades, the robot arm. The line runs on a real model of its flow, so every queue, every idle station and every count on the boards is true at that second. Words come in Nunito, figures on seven-segment displays, and the steps of the story are the stations of the line. For how something is made, processes and their steps, throughput and capacity, bottlenecks, production, logistics and operations.

This file is the look contract: palette, medium, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a well-made explainer about a factory: one hall seen square from the side, a pale wall with faint seams, steel columns braced up to a roof beam, a conveyor on its legs over a grey floor, and on it machines in a single row, every one outlined in dark ink, built from rounded blocks in soft grey with blue panels and yellow moving parts. Each station can be read without a word: what goes in on the left, what its tool does, what comes out on the right. The pieces on the belt keep their spacing, wait in front of a busy machine and never overlap. Each sign names its step and carries its number; the light on each machine says whether it works (green), waits (amber) or holds the line up (red). Every number is the line's own: counters count the pieces that left their station, the gate counts what left the line, the board's target and actual rate come from the takt. A frame fails if a piece floats, jumps or passes through a machine, if a light or count disagrees with what the belt shows, if anything yellow stands still for good, if the scene tilts into perspective, or if a machine, box or board carries a maker's name, a logo or the look of a known product.

## Beside its neighbours

`iso-infographic` builds little worlds in isometric tiles with three-tone solids, crowds of people and an orange flow between places; here the view is a flat side elevation, every shape has an ink outline, nobody appears, and the flow is the belt itself with its counts. `simulation` films a tabletop experiment in light and depth, a population of small creatures following rules; here the model is a production flow drawn flat, and what it shows is takt, queue and output. `microgame` throws a hero into five-second party games with bursts and stamps; nothing here is a game, there is no hero, and the pace is the line's even beat. `midcentury-toon` is a 1950s classroom cartoon with two hosts on cream paper with print dust; here there are no characters, the line is clean and new, and the hall is lit like a modern plant. This project's `mechanism` shows how one machine works inside, in 3D; here the machines are friendly blocks and the subject is the sequence, the beat and the bottleneck.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#e8ebe8` | The hall wall: the ground of the film and the colour every exit leaves |
| `--ink` | `#1d2428` | Every outline, what is said |
| `--soft` | `#4b565c` | Sub lines and spec lines |
| `--grey` | `#7d878c` | Units, small labels |
| `--panel` | `#2f6fbf` | Signal blue: station signs, panels, the kicker plate, the one pipe under the roof |
| `--move` | `#f5b50e` | Signal yellow: only what moves (hooks, rams, blades, arms, the crane) |
| `--stop` | `#d9392b` | Stop buttons, the red light, the bottleneck's sign and tag |
| `--go` | `#2ea65a` | The green light, the end sign, a count that keeps up |
| `--wait` | `#f39a1e` | The amber light: a station blocked or starved |
| `--accent` | `#6c3fe0` | The product's own colour (its label, tape, glaze or paint) and the marked word; a prop (`color`) |
| `--screen` | `#142026` | Displays and boards |
| `--digit` | `#ffb03a` | Lit segments; unlit ones stay faintly visible in `#253338` |
| `--font` | Nunito | Titles, statements, signs, board labels (follows the film's main font) |
| `--mono` | JetBrains Mono | The figures in spec lines |

The machines keep their own greys (`#dde1de` bodies, `#eef1ee` lit tops, `#bcc3bf` shaded feet), the steel of columns, gates and posts `#a6aeb3`, the belt `#2a2f34` with its cleats, kraft board `#c9a26b` for the boxes. Green digits (`#7dffa8`) mark a count that is keeping up or a piece that has just passed the gate; red digits (`#ff6b5e`) a count that has fallen behind.

## The medium, and how the kit makes it

Everything is drawn on one 2D canvas in world units: the top of the belt is y = 0, stations stand 72 units apart, the signs hang at −75 on a rail under the roof beam at −116, outlines are 0.55 units wide and fine lines 0.32. A camera fits the line's box into a room of the frame for each format, or follows a station, the gate or the hall for the blocks that come close. In a wide frame the line stands in one row; in a tall or square one it breaks into rows on decks like the lines of a paragraph, and a piece that leaves a row at the right enters the next one from the left.

The flow (`kit/line.js`) is worked out piece by piece: each one is released at the takt (the slowest station's time plus the time to close a gap, unless a takt is given), runs at 30 units a second, keeps 21 units from the piece ahead, waits while the station ahead is busy, is worked for that station's time, and leaves only when there is room on the belt behind it. A station that cannot hand on its piece is blocked; one with nothing to do is starved. A line can start full (warm) or empty with its first piece coming in (cold), and a station can slow down from a given second. Since every position follows from the releases, any second of a scene can be drawn on its own.

What a station is follows from the name of its step (`kit/machines.js`): words like mischen, formen, backen, schneiden, füllen, verschließen, etikettieren, prüfen, lackieren or verpacken pick one of eleven machines (mixer, press, oven, slicer, filler, robot, labeller, scanner, washer, painter, packer); `machines` sets them by hand. The piece (`kit/items.js`) starts as what the line needs: a heap of flour for a bakery, an empty jar for a filler, a steel blank for anything else; every machine turns it into its next state (kneaded, shaped, baked, sliced, filled, capped, fitted, labelled, painted, checked, boxed), and slow changes such as baking or filling blend while the piece is inside. Each machine is drawn in two layers around the piece, so tools come down onto it and housings hide it.

## What is drawn

Production lines of our own design for whatever process the story names: one to eight steps, each a station with a machine of our own drawing. The hall around them: a pale wall with seams and a dado, high windows in the wide view of `place`, steel columns with knee braces up to a roof beam, one blue pipe, a wall clock on a column, an overhead crane with a pallet on its runway, light gates at the end, boards on chains or on the wall. Products are everyday and generic (bread, juice, housings), the box label carries only the product colour and a bar pattern. People do not appear, nor do hands, faces or mascots: the machines are the actors. Nothing carries a maker's name, a logo, a type plate or the shape of a real product, vehicle or brand.

## Type

Titles in Nunito 900 at −0.03em and 0.98 line height, up to two lines; statements in Nunito 850 at −0.022em, up to four lines, the marked word in the accent. Kickers sit on a small signal-blue plate like the station signs: white Nunito 900 capitals tracked 0.16em, an ink border and a hard ink edge underneath. Sub lines in Nunito 700 in `--soft`; spec lines in Nunito 750 with their figures (stations, takt, rate) in JetBrains Mono 700 and ink. Station signs are blue plates with a white number disc and the name in white Nunito 900; the end sign is green with a tick; a slowed station's sign turns red. Board heads and row labels in Nunito 900 capitals, tracked. Every count, rate and takt on the line is shown on seven-segment digits. Numbers follow the page's locale: `1.328`, `2,8 s`.

## Motion

The line moves by its flow only. Pieces glide at belt speed and stop in front of a busy station; each machine runs its cycle while it holds a piece: the hook drops into the heap and turns, the ram presses and springs back with a puff, the oven window glows and the loaf browns, the blades come down, the box lowers over the piece, the arm swings to its bin, picks a part and sets it on. A station's counter goes up when its piece leaves; the light gate at the end flashes green and its counter ticks. Lights change with the flow: green while working, amber when blocked or starved, red at a station that holds the line up. Signs drop onto the rail one after another, the current one lit in the steps; cameras only ease and drift (the statement leans in slowly, the place block slides along the hall). At the end of a shift the line's own time runs down to a stop, the stations go dark one by one and the belt coasts to rest. Title words rise one by one. Exits fade the picture to the bare wall in 0.7 s while the type sinks and fades: the last frame of a block is the clean background.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The whole line running, every stage of the product visible at once; signs drop in, a board counts target and actual pieces, a spec line reads stations, takt and rate off the line | `title`, `kicker`, `sub` (`{n}`, `{takt}`, `{rate}`), `board`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/bottleneck.html` | Signature: one station slows down; pieces queue in front of it, the stations before it block and the ones after it starve, its sign and light turn red, and on the board the actual rate falls behind the target while the takt goes up | `title`, `kicker`, `sub` (`{slow}`, `{takt}`), `slow`, `factor`, `at`, `tag`, `board`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/steps.html` | The steps as the line: it stands empty, the first piece comes in, each station starts as it arrives, its sign lights and a card names the step with a note | `title`, `notes`, `per`, `at`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/number.html` | The end of the line close up under a big board: the figure counts up, then every piece through the gate adds one | `value`, `from`, `decimals`, `live`, `label`, `unit`, `sub`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/statement.html` | One station close at work, piece after piece, its counter ticking, the sentence beside it | `text`, `kicker`, `station`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/compare.html` | Two lines one above the other, the same stations, one slower by the ratio of the two figures (at most five times); a display beside each counts up to its figure, the faster one green | `title`, `aLabel`, `aValue`, `bLabel`, `bValue`, `unit`, `lower`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/place.html` | The hall from further back with its windows, the crane carrying a pallet, the hall's name painted on the wall and the place name over it, the line small below | `place`, `kicker`, `sub`, `hall`, `steps`, `machines`, `end`, `color`, `out` |
| `blocks/outro.html` | The end of the shift: the line runs down, the stations go dark one after another, the board reads the final count | `text`, `sub`, `stop`, `board`, `steps`, `machines`, `end`, `color`, `out` |

Every block works in 16:9, 9:16 and 1:1, returns its text elements as actors and ends on the bare wall after `out`.

## Kit

| File | What it gives |
| --- | --- |
| `kit/plant.js` | `plant()`: a whole line for one scene (names, machines, layout, camera, flow, product states) and its `draw` call (hall, decks, machines, belt, pieces, signs, lights, clock, gate, switching off); `LINE_PROPS` |
| `kit/line.js` | `layout` in rows, `fit` (camera), `pathOf` (the belt's path through the rows), `simulate` (the flow: releases, waiting, blocking, starving, slowing), `WORK` and `HIT` per machine, the belt, decks and light gate |
| `kit/machines.js` | The eleven machines in two layers, `kindsOf` (machines from step names), panels with counters and stop buttons, stack lights, station signs |
| `kit/items.js` | The product's states and how each machine changes them; pieces, boxes, labels, parts, ticks and puffs |
| `kit/hall.js` | The hall (wall, columns, roof beam, pipe, windows), the wall clock, boards and big panels on chains or on the wall, the crane |
| `kit/draw.js` | Palette, outlined blocks, discs, bolts, vents, lamps, stack lights, stop buttons, hazard stripes, seven-segment digits, screens, dials, cables, canvas text |
| `kit/frame.js` | The canvas rig, the exit (`exitOf`), the fade to the wall, scrims behind type |
| `kit/kit.js`, `kit/theme.css` | Text helpers (`setSpec` for spec lines), formats, fonts; tokens and classes (`.kicker`, `.title`, `.line`, `.sub`, `.spec`, `.pair`) |

## Don't

- Don't move a piece by hand: every position comes from the flow, and a queue only grows where the model says it does.
- Don't paint anything yellow that never moves, anything red that is not a stop or a bottleneck, anything green that is not working, finished or keeping up.
- Don't write a count, rate or takt the line did not make; figures from the story go on boards and displays as props.
- Don't draw people, hands, faces or mascots, and don't give a machine eyes.
- Don't tilt the view: no perspective, no isometric, no cast shadows on the wall, no gradient ground.
- Don't let a sign, board or caption cover a machine's working part or the piece under it.
- Don't put a brand, logo, maker's plate or real product on a machine, box, board or sign.
- Don't cut a station in half at the edge of a wide shot of the whole line.

## Pitfalls

- Canvas `shadowBlur` comes out slightly different depending on what was drawn before (the browser caches blurred masks), which breaks determinism: glows are drawn as wide, faint strokes.
- A cold-started line has no history: a station is starved only after its first piece has left, or every light starts amber.
- Station names run long in German: a sign is limited to the pitch less 16 units and shrinks to fit, or it runs into the clock and the next sign.
- A tool must come down to the piece's current height, which changes from station to station; take it from the station's info, never from a fixed number.
- A slowed station takes longer than a clip to build a visible queue: the board's falling rate and rising takt carry the story while the queue grows.
- The visible speed ratio in `compare` is capped at five, and the slower line's takt is set to exactly that ratio times the faster one's, so the pieces show the true ratio.
- Columns stop at the roof beam, and in a tall frame the board hangs on the wall between the type and the roof beam, or is left out when a long title leaves no room for it; chains or columns through the frame cut the type.
- Text a person may retype stays in the page with `data-prop`; text drawn on the canvas (signs, boards) cannot be clicked in Studio.
- The exit must reach the bare wall: check the frame after `out` + 0.7 s.

## Lineage

Inspired by the Assembly-Line Diagram style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. Its factory cut open inside a silhouette, rooms on floors joined by coloured pipes, is answered here with one production line in a light hall run by a model of its flow: each station works for its own time, pieces wait their turn, counters and boards show what the line makes, and one slow station visibly holds up everything behind it.
