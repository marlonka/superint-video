# transit-map: art direction

An explainer drawn as the schematic map of a city's trains, the folded sheet you find in a station's rack. Every line runs at 0°, 45° or 90°, turns on a round corner and wears one colour of a coded palette; where lines run together they keep the same small gap. A station is a short tick on the side its name is set, a white ring with a black rim where lines meet, a bar across the line where it ends. Every name stands beside its station in a clean sans and never crosses a line; a pale river and two parks lie under the network, the sheet still shows where it was folded, and small white trains run up and down. The signature is a line that extends station by station: it slows into each stop, the tick or the ring pops up, the name is set, and it runs on while the map moves along with it. The rest of the film is drawn in the same hand: a number written in lines with rings for its points, a comparison as lines leaving one corridor, steps as the line diagram over a train's doors, a station picked out on a card, the last word at the end of the line. For networks and systems, routes and connections, plans and expansions, and anything that grows over time.

It is not `blueprint`, which is folded too but is a drawing in white line on Prussian blue, made in drafting order with dimensions, hatching and balloons; here the print is in full flat colour on warm paper and follows a map's conventions, not an engineer's. It is not `swiss-motion`, where one grotesque in black and one red sets itself on a visible grid to the beat; here the type serves the map, each name beside its station, and colour is a set of codes, one per line. It is not `map-explainer`, which flies a camera over a geographic globe and terrain with relief, borders and shipping lanes; here there is no geography but a river and two parks, no scale and no north, and distances are not true: the map is a diagram of who connects to whom. And it is not `flow-field`, where thousands of streamlines are computed from wind or water; here every line is placed by hand, at three angles only, and means a route.

This file is the look contract: palette, medium, shapes, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a piece of a printed network map, or for a sign or panel of the same system: warm off-white paper, flat colour without gradients, lines only at 0°, 45° and 90° with round corners, every station marked by a tick, a ring or a bar, every name upright (or at 45° in the line diagram) beside its station and clear of every line, one sans family for every word, white panels with a soft shadow for words that are not names. A frame fails if a line runs at any other angle or ends without a bar, a name crosses a line or floats with no station, two lines share a colour, anything has depth, a texture or a glow beyond the paper's folds, or if it shows a real city's network, line colours, names or signs.

## Palette

Tokens in `kit/theme.css` (for HTML). The canvas takes its colours from `kit/net.js` (`PAPER`, `INK`, `MUTE`, `RAIL`, `WATER`, `PARK`) and the lines from `LINES` in `kit/city.js`.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f3f1ea` | The sheet; also the casing round every line, so crossings stay clean |
| `--ink` | `#1c1c1a` | Names, titles, ring rims, the leader, the sign |
| `--mute` | `#6f6c66` | Kickers, notes, names of stations a scene is not about |
| `--rail` | `#c4c0b6` | Grid dots behind a figure |
| `--water` | `#c9dfe8` | The river (its banks a shade darker, its name in spaced capitals) |
| `--park` | `#d9e6cc` | Parks |
| `--l1` | `#e0442e` | Line 1, red |
| `--l2` | `#2a5db0` | Line 2, blue |
| `--l3` | `#1d9566` | Line 3, green |
| `--l4` | `#f0a91c` | Line 4, saffron (the ring line) |
| `--l5` | `#8c4a9e` | Line 5, plum |
| `--l6` | `#1b9db5` | Line 6, teal |
| `--l7` | `#e46f9a` | Line 7, pink |
| `--l8` | `#8f8a2a` | Line 8, olive |

- **A colour is a line.** Each colour names one line everywhere in the film: on the map, on its bullet, in the legend, in a caption's marked word. Never two lines in one colour, never a line colour as decoration of something that is not a line or about one.
- **Pale means "not now".** A scene that is about one line or one station keeps that one in full colour and mixes the others 60 % towards the paper (`mix(colour, PAPER, 0.6)`); their rings get a grey rim and their names drop to a third or a half.
- **White is for what sits on the map**: rings, trains, the terminus capsule, panels and cards. The only dark plate is a sign.

## The medium, and how the kit makes it

- **Vectors on one canvas.** Every scene draws the whole frame into one canvas (`.map`) from `kit/net.js`; the words of each text prop also stand in HTML over the picture in transparent ink (`proxy()` in `kit/type.js`), so Studio can find them. Nothing is a bitmap but the fonts.
- **Lines on three angles** (`route(points, r)`): a line is a list of grid points; every segment must be at 0°, 45° or 90° (anything else throws), and each corner becomes a tangent arc of radius `RULE.radius` (1.15 grid steps), smaller where a segment is short. A loop starts in the middle of its first segment so that all its corners are round. `pointAt`, `trace` and `project` walk along the result, so a line can be drawn up to any length and a station found by its distance along it.
- **The network** (`network(def)`): lines and their stops become stations merged by position; a station on two lines or more is an interchange (ring), the first or last stop of an open line a terminus (bar), anything else a stop (tick). `RULE` holds the map's proportions in grid steps: line 0.44 wide with a 0.13 paper casing, ticks 0.3 long, rings 0.5 in radius with a 0.16 rim, bars 0.62 to each side.
- **Names set like a printed map** (`labels(net)`): each station tries eight places round itself (east, west, north, south and the four diagonals), ordered by the directions of its lines so that a name beside a vertical line goes east or west and one on a horizontal line goes north or south; a place is refused if it touches a line (grown by half its width), another station, a name already set, a panel to keep clear of or the frame. Interchanges are placed first, then termini, then stops; long names try two lines; a name that fits nowhere beside its station tries again a little further off. The tick of a stop then points to the side its name went (`ticks`). Names are set once in grid units and drawn at the camera's scale with a paper halo (`names`); `inside()` fades a name as it reaches the frame's edge, so a moving camera never shows half a word.
- **The camera** (`cam(cx, cy, k, W, H)`) is a centre and a scale: geometry is drawn in world units (`world`), text in screen pixels (`screen`). The signature's camera follows a point a little ahead of the growing line, averaged over the last second, and keeps it in the part of the frame the panel leaves free, inside the map's bounds; the place block zooms on a log scale while the station glides to its spot.
- **The ground and the sheet** (`ground`, `waterNames`, `folds`): parks as round-cornered fields, the river as a band with darker banks and its name along it in spaced capitals, then the folds over the print: soft creases at fixed places of the sheet (`CITY.folds`), a shadow on one side and a little light on the other, so they move and scale with the map.
- **Trains** (`trains`): white cars with an ink outline and a dark dot at the front, one every nine steps or so, running at 2.2 steps a second, to and fro on open lines and round on the ring; given `span`, a car only runs where its line is drawn.
- **Bundles** (`bundle`, `offset`, `sideRadius`): lines that run together are one centre line offset to both sides by a pitch, each corner radius widened or narrowed by its offset so the curves stay concentric. The statement, the chart's corridor and the outro are built from it.
- **Line digits** (`kit/digits.js`): every figure is drawn on a grid four steps wide and seven high with the map's own lines and corners: a bar at each open end, a ring where two strokes meet, a ring alone for a point. Each digit takes the next line's colour.
- **The city** (`kit/city.js`): one invented network on a 48 × 32 grid, the same in every block, so the film feels like one map: five lines, eleven interchanges, a river and two parks. A block may rename stations (`stations` in `line`, `name` in `place`), never draw a real network.

## Shapes, line and light

- Three angles and round corners, nothing else: no curves of free shape, no other diagonal. A line that has to get somewhere turns in steps of 45°.
- Lines run together at one pitch (1.3 to 1.45 times their width) and keep it round the corners; where they part, they part at 45°.
- Every end is finished: a bar across a line's end, a capsule where several lines end together, a dot where a leader leaves a card.
- Shapes are flat. The only shadows are the soft ones under white panels and cards (2.4 vmin blur, offset 0.5 vmin down); the only light is the fold's highlight.
- Panels and cards are white, corners 1.2 vmin round; signs are an ink plate with 0.9 vmin corners. Leaders are thin ink lines at 0° or 90° and then 45°, ending at a black ring round the station.

## People, places and things

- **No people.** The city is the cast: its lines, stations and trains carry the story.
- **The invented city**: line 1 runs east–west through the centre, line 2 north–south, line 3 on the diagonal from the north-west to the harbour, line 4 is the ring, line 5 climbs from the south harbour to the north bank; the river Silberbach comes in from the north and turns south through the centre. The station names are plain German words for places any city has (Hauptbahnhof, Markt, Theater, Südpark, Hafen); they belong to no real network.
- **Things**: line bullets (a disc in the line's colour with a white numeral), interchange rings, terminus bars, the terminus capsule, trains, the legend (a bullet and the line's two ends), a white card with a ring and leader to its station, a dark sign with an arrow in a red disc.
- **Never** a real network's map or its shape, a real system's line colours or numbering as a set, a real operator's name, logo, bullet shape, sign, typeface or station names, and never a real city's stations unless the user puts their own words into a prop, which only renames a station of the invented city.

## Type

One superfamily, OFL, shipped in `kit/fonts/` (latin and latin-ext, variable): **Red Hat Text** for every name, note, label and the legend; **Red Hat Display** for titles, figures' units, captions and the bullets' numerals. Kickers are Red Hat Text 700 in capitals spaced 0.12 to 0.14 em. Stops are named in 500, interchanges and termini in 700. The `*word*` of a title, caption or sentence takes the colour of its line.

Sizes in vmin (`u` in the kit, a hundredth of the short side), 16:9 / 9:16 / 1:1:

| Role | Face | Size |
| --- | --- | --- |
| Outro's big word | Display 800 | 19 / 15.5 / 13.5 |
| Statement | Display 800 | 9.0 / 9.6 / 7.8, up to 3 / 6 / 4 lines |
| Place card's name | Display 800 | 8.0 / 9.4 / 7.8 |
| Title on the map | Display 800 | 5.6 / 7.4 / 6.4, up to 3 lines |
| Captions (steps, chart) | Display 800 | 6.2 / 6.8 / 6.0 |
| Signature panel's title | Display 800 | 4.6 / 6.2 / 5.2 |
| Number | line digits | 36 / 17 / 28 % of the frame's height; unit Display 800 7.0 / 7.2 / 6.6 |
| Station names on the map | Text 500 / 700 | 0.62 grid steps: about 2.7 in the title's 16:9 view, 3.7 to 3.9 close up |
| Step names (at 45°) | Text 500 / 700 | up to 5.2 / 5.6 / 4.8, fitted to the room |
| Chart rows and values | Text 500 / 700, Display 800 | 3.5 / 4.0 / 3.6 and 3.9 / 4.6 / 4.2 |
| Notes, card text, the number's meaning, the outro's line | Text 500 | 3.4 to 4.6 |
| Legend, key, sign | Text 600 / 700 | 2.35 / 2.9 legend, 2.7 key, 3.3 / 4.2 / 3.6 sign |
| Kickers | Text 700 caps | 2.2 to 2.8 |

Lines are broken as evenly as their widths allow (`fit()` in `kit/type.js`), which also shrinks a text until it fits its lines.

## Motion

- **Lines are built, not wiped.** A line draws from its start along its route; in the signature it slows into each stop (an ease in and out per leg, 72 % of the time travelling), waits, and runs on. A tick or ring pops up with a small overshoot as the line reaches it, the name fades in a beat later, everything else stays where it is.
- **The map never jumps.** The camera rides along with the head of the line or zooms on a log scale; names come in and go out softly at the edges.
- **Trains run all the time** on the lines a scene is about, at one steady speed; they are the pulse, not the story.
- **Bundles come in together**, one line a few hundredths of a second behind the other, and leave by running on out of the frame or into their ends.
- **Words rise and fade**: line by line, about 2.4 vmin up while they fade in over half a second; a card rises the same way. No bounce, no spin, no type that moves after it is set.
- **Exits** (`out` on every scene): lines draw back or run on into their ends, the panel lifts, the words fade; a block that has left is empty paper.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The whole map of the city with every name, the folds and running trains; a white panel with the kicker, the title and the legend. Frame 0 is the full picture | `kicker`, `title`, `out` |
| `blocks/line.html` | The signature: one line extends station by station over the faded network, stations and names arriving with it, the camera riding along; a panel with the title, the line's bullet and ends and a row of dots counting its stations | `kicker`, `title`, `line`, `colour`, `stations`, `stationSeconds`, `out` |
| `blocks/statement.html` | One sentence over a bundle of five lines that run in from the left, turn 45° and leave the frame, an interchange across them where the source is named | `kicker`, `text`, `source`, `colour`, `out` |
| `blocks/number.html` | A number written in line digits, each digit a line of its own colour with bars and rings, over the dots of its grid; the unit beside or under it, the meaning below | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Steps as the line diagram over a train's doors: a station per step, names at 45° (beside the line in 9:16), numbered bullets; a train runs from stop to stop, the line full behind it and pale ahead | `caption`, `steps`, `stepSeconds`, `colour`, `out` |
| `blocks/chart.html` | A comparison as lines leaving one corridor: each turns off at its row, passes a ring at zero and runs as far as its value, a tick per step of the scale, a bar and the value at its end; one row in the highlight colour, the others pale; a key says what a tick is | `caption`, `values`, `labels`, `unit`, `step`, `highlight`, `decimals`, `colour`, `out` |
| `blocks/place.html` | From the whole city, without names, the map closes in on one station; its lines keep their colour, a ring is drawn round it and pings, a leader runs to a card with its name, its lines' bullets and a sentence | `kicker`, `name`, `detail`, `station`, `names`, `out` |
| `blocks/outro.html` | The end of the line: five lines run in, each with a train at its head, and stop at one long terminus; the big word, a line of thanks, and past a dotted footpath a sign for the next ride | `text`, `line`, `sign`, `out` |

Every block draws in all three formats from its own layout table, takes clip-local time, and returns its actors (`caption`, `chart`, `card`, `station`, `train`, `terminus` and so on).

## Kit

| File | What it holds |
| --- | --- |
| `kit/theme.css` | The two faces (`@font-face`, latin and latin-ext), the tokens, the `.map` canvas and the transparent `.words` proxies |
| `kit/kit.js` | `fontsReady`, eases `E` and `ramp`, seeded `R`, `canvas`, `bySize` (caches a layout per size and props), `formatOf`, `count` (locale numbers), `list`, `numbers`, `mix`, `hex` |
| `kit/type.js` | `TEXT`, `DISPLAY`, `METRIC`, `fontOf`, `runs` (the `*word*` marks), `measure`, `wrap`, `wrapEven`, `fit`, `letter` (with a halo), `block`, `proxy`, `hide` |
| `kit/net.js` | `RULE` and the colours; `route`, `pointAt`, `trace`, `project`; `network`, `reachOf`, `pieces`, `labels`, `inside`; `cam`, `world`, `screen`; `paper`, `ground`, `waterNames`, `folds`, `drawLine`, `ticks`, `rings`, `names`, `bullet`, `trains`; `offset`, `sideRadius`, `bundle` |
| `kit/city.js` | `LINES`, the invented `CITY`, `legendOf`, `endsOf` |
| `kit/digits.js` | The line-digit glyphs, `layout`, `drawFigure` |
| `kit/fonts/` | Red Hat Text and Red Hat Display, variable WOFF2, and `OFL.txt` |

## Don't

- Don't draw a line at any angle but 0°, 45° and 90°, or bend it any way but on a round corner; `route()` refuses the first.
- Don't let a name cross a line or stand where no station is; add the panel's rectangle to `avoid` when calling `labels()` and let it decide.
- Don't give two lines one colour, or use a line colour for anything that is not about its line.
- Don't use gradients, textures, 3D, perspective or glows; the folds are the only texture and the panel shadows the only depth.
- Don't add a north arrow or a scale bar: the map is a diagram, and its distances are not true.
- Don't copy a real network: its shape, its colours as a set, its numbering, signs, operator name, logo or bullet shapes, its typeface or its station names.
- Don't draw people or faces.
- Don't animate words after they are set, and don't cut a half-drawn line: use `out`.

## Pitfalls

- **Names placed once fall off a moving frame.** In the signature and the place block names were cut in half at the edges as the camera moved; `inside()` now fades each name in the last 0.6 vmin before the edge. A name that found no free side at all (a station hemmed in by the ring and a diagonal) was simply missing until the label pass learnt to try a little further off, and the station moved half a step.
- **Trains read as gaps.** Cars drawn in the paper colour looked like breaks in the line; they are white with an ink outline and a dot at the front.
- **A camera that only follows the head shows empty paper.** At the line's first stop the head was centred over nothing and the panel hid the line's far end in 9:16; the camera now places the head in the part of the frame the panel leaves free and stays inside the map's bounds.
- **A bundle's inner corner can turn inside out.** With a corner radius smaller than the bundle's half-width, `sideRadius()` gives the inner lines a negative radius; the outro's radius is the half-width plus 3 vmin.
- **The train jumped ahead in the steps.** Taking the furthest position over all legs (including legs not begun) put it at the next-to-last station from the start; its position comes from the last leg that has begun.
- **A leader at 45° can lie on a line.** At the main station a line runs in at 45° from the upper left, and the first leader ran right along it; the card now stands below and to the left, so the leader always rises from the lower left, and names under the card or the leader stand down while it is up.
- **Exits left things floating.** When lines drew back, their ticks and trains stayed in the air; `ticks()` takes `from` and `trains()` takes `span`.
- **A 45° name ran out of the 1:1 frame.** The last station's name at 45° needs room to the right as well as above; its size is fitted to both.

## Lineage

Inspired by the Transit Map style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
