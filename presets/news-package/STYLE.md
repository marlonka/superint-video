# news-package: art direction

The evening news of a channel of our own, built entirely in code. The channel is called Lotse (a harbour pilot: the one who brings you in), and its mark is two squares side by side, paper and signal red, like the flag a ship flies when a pilot is on board. Its studio is a virtual set: a curved LED wall eleven metres from the desk, light fins beyond its ends, a desk of three blue slabs, rings of light on a black floor that mirrors everything. Its pictures are b-roll rendered in code: a city of our own at blue hour across a river with a new bridge, a container port at dawn with four cranes over a ship, an aisle of servers with their lights blinking. On top sits the channel's graphics package: the bug, the ticker, straps with a blue tab and a headline on paper, a price board, a market chart, a running order with live thumbnails, a live location with a pin and a fact card, and the channel's wipe between segments. The film's facts become news: a sentence is a headline strap over a picture, a number is a price board, steps are the programme's running order, a comparison is a chart against a mark, a place is a live cross.

Beside its neighbours: `editorial-data` lays a data story out on a printed page; here the data are a broadcast's, on boards in a studio, in motion, with a ticker running. `swiss-motion` and `text-flash-cuts` make the type the whole picture; here the type is always a graphic on a picture: a strap, a board, a tag. `game-show` also has a studio with an LED wall, but it is a lit stage for a contest that lands on the beat; this set is cool and calm, and nothing in it dances. `satellite-briefing` and `visual-investigation` show evidence; this preset's pictures are symbolic and are labelled so ("Symbolbild"), and its authority comes from the channel's calm, not from proof.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of one channel's news broadcast: the channel's mark and name in the top corner; a picture that is clearly a camera's (the studio or b-roll, moving slowly, with depth, light and a little grain), never a flat colour field except during the channel's wipe; words only inside the package's graphics (tab, paper headline, night-blue subline, board, card, tag, ticker), never loose on the picture; one ultramarine for the channel, red only for "Live", alarms and falling prices, green only for rising ones; every figure with its source line, and every source line saying the figures are examples unless the brief gives real ones. A strap in another colour, a second typeface, a picture without a camera or a figure without a source is a defect.

The reference style fell short in ways this one must not repeat. It was graphics on a black ground with a yellow accent and nothing behind them: no studio, no space, no camera, and where it needed pictures it used generated stills that did not move. Its lists and boards were stacked boxes that appeared one after another, with no house motion tying them together. Its channel mark was a name in a yellow parallelogram, and its headlines carried real companies, products and indices. Here everything has a place in a set and a camera on it, the pictures are scenes that move, one motion runs through every graphic, and the channel, its places and its figures are our own.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--night` | `#060a16` | The film's `background`; the studio's dark; the subline and ticker lane at 90 %. |
| `--panel` | `#0c1430` | Boards and cards (a gradient from `#0e163a` to `#080c20`). |
| `--brand` | `#3341ff` | The channel: tabs, the ticker's label, a board's top edge, the subline's left edge, the area under a chart's line, `*emphasis*` in headlines. Also the set's light fins, floor rings and desk fronts. |
| `--brand-deep` | `#141a6b` | The channel's wipe, the LED wall's ground, light boxes in the set. |
| `--signal` | `#ff3b2f` | "Live", the red half of the mark, the ticker's separators, a mark line on a chart, falling prices, a pin's foot. Never a headline colour. |
| `--paper` | `#f4f1e8` | Headlines (with `--ink` text), the place name, callouts, pin labels, the white half of the mark. |
| `--ink` | `#0b1020` | Text on paper. |
| `--rise` / `--fall` | `#1fcf86` / `#ff3b2f` | Price changes only, with an arrow, never alone. |
| `--muted` | `#a3abd0` | Units, axis labels, the source line, second lines. |
| Set | floor `#0b1020`, wall ground `#0d1360` to `#070a33`, fins `#3341ff` and `#e8ecff`, key light `#fff1de`, rim lights `#3b49ff` | The studio: cool, blue, with one warm key on the desk. |
| City | sky `#0a1736` to `#4f6f9f` with a `#ff9259` glow, facades `#171f2c` to `#2b2f3a`, windows `#ffa047` and `#b3d1ff` | Blue hour, lights on, the river mirroring them. |
| Port | sky `#5b7aa6` to `#f4b46e`, cranes `#b5442f`, ten container colours from rust to pale grey | Dawn, warm haze, long reflections. |
| Servers | racks `#2a2f38`, lights green, blue and amber, strips `#e2ebff`, the door `#2a5bff` | Cold and clean, a cool haze down the aisle. |

## The medium, and how the kit makes it

Four layers, back to front. (1) The picture: `kit/world.js` is a small WebGL2 renderer of boxes. Everything in the sets is a box with a centre, a size, a turn about the vertical, a material and a colour; diagonals (a crane's stays, its A-frame) are rows of small boxes. The materials are worked out per pixel: facades with floors of windows, some lit in warm or cool light, averaged to a glow where they are smaller than a few pixels so distant towers do not shimmer; containers with corrugation, rails and grime; server racks with perforated doors and status lights that blink at their own rates; the LED wall, which shows a picture and graphics behind a pixel grid that only appears close up; a glossy floor and water that mirror the scene (it is drawn a second time, mirrored about the ground, at half size); glass; emitters, some of which blink like aviation lights. A sky with a sun glow, cloud bands and stars sits behind, fog with height falloff in front, and a filmic curve on top. (2) The camera's finish: `Film` in `kit/sets.js` copies the render into the frame and adds bloom from two blurred, thresholded copies, a soft vignette and fine grain that changes every frame but is the same for the same frame. (3) The package: HTML graphics in `kit/theme.css` and `kit/news.js` (bug, ticker, straps, boards, cards, tags), with canvases for lines, pins and charts between them where a line must sit above a board. (4) The channel's wipe, on a canvas over everything.

The LED wall is the medium's centre. `paintWall` draws its graphics into a 2048 × 456 canvas (the arc unrolled): the channel's blue with light lines drifting along it and outline marks at the ends, and in the middle either the channel's name large or a window in which a b-roll set renders live, with a short headline band under it. The renderer undoes its own filmic curve for the wall, so the wall shows what was painted, a little brighter, and the camera's bloom does the rest.

## Shapes, line and light

Rectangles with square corners, nothing rounded: tabs, panels, boards, the mark's two squares. A graphic has a coloured edge it grows from (the tab's blue, a board's blue top, the subline's blue left edge). Lines are hairlines on boards (rows, grid), a white line for data (0.4 vmin) with white points, a red dashed line for a mark. Light in the set is cool and indirect: the wall and the fins light the floor, one warm key from the front lights the desk, the floor mirrors the lit things with a fresnel falloff. In the b-roll, light is the place's: a low sun through haze at the port, windows and street lamps at blue hour, white strips over the aisle. Bloom is soft and only on lights; nothing flashes.

## People, places and things

No people. The studio is shown empty, as a set is before and after the programme; nobody reads the news, and no face, figure or silhouette appears in the pictures. The places are our own and generic: a city by a river with towers, a bridge and a promenade; a container terminal with a ship, cranes and a yard; a data centre. No landmark, skyline, ship, crane maker, company, logo or flag is copied. Containers are plain colours without lettering. The channel is our own: its name is a prop (`channel`, default Lotse) and its mark is two squares; never a real broadcaster's name, colours, studio, music, typeface or graphic layout, and nothing a viewer would take for one. Indices, prices and figures in the defaults are invented ("Leitindex"), and every source line says "Beispieldaten" or "Beispielmeldung". The b-roll carries the label "Symbolbild" because it is not footage of the event.

## Type

Archivo, one variable family, at three widths. Condensed (78–86 %) and bold for tabs, the ticker, sublines, labels and table rows, uppercase with tracking for tabs and labels. Normal width (88–92 %), extra bold, for headlines on paper, tight but never touching; `*emphasis*` turns a headline's words channel blue. Ultra-expanded black (125 %) only for the channel's name in the bug, on the wall and in the wipe. Figures are tabular everywhere they change (the price board, the chart, the clock on the place block), with a real minus sign and German separators (18.432,17; −0,42 %). Sizes in vmin: headlines 5.6–7.4 (straps fit their measure in at most two lines in 16:9 and three in 9:16 and 1:1), boards 13–19 for the main figure, rows 2.6–3.4, labels 1.5–2.

## Motion

One house motion for every graphic: it wipes open from its coloured edge in 0.3–0.4 s (ease out), its words slide in from the left behind the wipe 0.03 s apart, it holds dead still while the picture keeps moving, and on `out` it wipes shut toward the same edge. A strap's parts come one after another: tab, then the paper headline, then the subline 0.45 s later. Boards count: the price rolls from yesterday's close to today's value in 1.3 s, the change chip pops in after it, the day's line draws from left to right, the rows of other prices wipe in 0.14 s apart. Charts draw month by month and the last value rides at the line's tip. The ticker crawls at a constant speed, right to left, forever. Cameras move slowly and continuously: the studio drifts and sways a little, the crane comes down at the open and rises at the goodbye; the b-roll moves like a dolly or a slow pan. The signature move is the push into the wall: the camera travels from the studio to the LED wall until the wall is the frame, and the picture carries on full screen. The channel's wipe (blue field with a slanted edge, a paper line and a red line leading it, the mark in the middle) covers the frame between segments: the title can end with it (`out`) and a block can open with it (`sting`). It is dark blue, never a white flash, and at most once per cut. The studio's lights come up group by group at the open and go down group by group at the end.

## Blocks

| Block | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The open: the studio dark, its lights coming up in a sweep while the crane comes down to the desk; the wall assembles the mark and the channel's name; then the programme's tab, the title and a line on the first strap; the bug. On `out` the channel's wipe covers the frame. | `channel`, `programme`, `title`, `sub`, `out` |
| `blocks/studio.html` | **Signature.** The studio with the wall showing the story: the picture live in its window, a short headline band under it; at `push` the camera travels into the wall until the wall is the frame, and the b-roll carries on full screen with the headline strap and the "Symbolbild" label. | `kicker`, `wall`, `text`, `sub`, `picture`, `push`, `channel`, `ticker`, `out` |
| `blocks/statement.html` | The headline over b-roll (city, port, servers or the studio): strap bottom left, bug, ticker, the "Symbolbild" label and the source line. With `sting` it opens with the channel's wipe. | `kicker`, `text`, `sub`, `picture`, `label`, `channel`, `ticker`, `source`, `sting`, `out` |
| `blocks/number.html` | The price board over the soft studio: one price large, rolling from the previous close to its value, the change on a green or red chip, the day as a line against the close; other prices in rows beside it (below it in 9:16 and 1:1). | `kicker`, `name`, `unit`, `value`, `change`, `decimals`, `day`, `when`, `quotes`, `source`, `channel`, `ticker`, `out` |
| `blocks/chart.html` | A line chart on a board: the line draws itself across the months, blue area under it, a red dashed mark line with its label, a paper callout where the line first crosses the mark, the last value on a blue tab at the tip. | `kicker`, `title`, `values`, `labels`, `decimals`, `mark`, `markLabel`, `callout`, `source`, `channel`, `ticker`, `draw`, `out` |
| `blocks/steps.html` | The running order: up to five stories in rows, each with its number, a live thumbnail rendered from a b-roll set, its headline and its topic; the rows wipe in, then a red edge walks down the list one story at a time. The studio is beside it (16:9) or above it. | `kicker`, `items`, `tags`, `pictures`, `every`, `channel`, `ticker`, `out` |
| `blocks/place.html` | A live cross: the place's b-roll, LIVE with the place's name and local time, a pin standing on the spot the story is about (it stays on it while the camera moves), and a fact card. | `name`, `clock`, `picture`, `pin`, `kicker`, `facts`, `source`, `channel`, `ticker`, `out` |
| `blocks/outro.html` | The goodbye: the crane rises away from the desk, the wall shows the channel and when it is back, the last strap says so; on `out` the graphics wipe away and the lights go down group by group, the wall last. | `kicker`, `text`, `next`, `channel`, `ticker`, `out` |

All blocks work in 16:9, 9:16 and 1:1 with layouts of their own (boards and lists stacked in the tall frame, cameras framed for it), and report their graphics as actors.

## Kit

| File | What it does |
| --- | --- |
| `kit/theme.css` | Tokens, Archivo at its widths, and the package: mark, bug, tab, strap, ticker, source line, tags, boards, change chips, rows, running-order rows. |
| `kit/kit.js` | Style-neutral helpers: fonts ready, springs and easing, words split for reveals, text fitting, check camera props. |
| `kit/m.js` | Small maths: clamps and easing, 3-vectors, 4 × 4 matrices, Catmull-Rom keys, a sine hash, colour mixing. |
| `kit/world.js` | `World`: the WebGL2 box renderer (materials, mirrored pass for floor and water, the LED wall's picture and graphics, sky, fog, filmic curve); `Boxes` to build a set; `camera()` with a projector to pixels for pins. |
| `kit/sets.js` | The sets (`studio`, `city`, `port`, `servers`), `shotOf()` (each set's camera move for every format, the studio's crane, side camera and push), `ANCHORS` for pins, `Film` (render, bloom, vignette, grain). |
| `kit/news.js` | Frame and margins, the house motion (`wipe`, `slideWords`, `fit`), the channel (`bug`, `ticker`, `strap`, `source`, `sting`), the wall (`paintWall`, `lightsOn`), `backdrop()` for boards, and helpers for German numbers and quotes. |

## Don't

- Don't show a real broadcaster's name, mark, colours, studio, music or graphic layout, or anything that could pass for one; the channel's name is a prop, keep it invented.
- Don't put a real company, product, index, ship, landmark or person in the defaults or in the pictures; prices and indices are examples and the source line says so.
- Don't use the b-roll as evidence: it is "Symbolbild". If the brief has real footage, it belongs in a different preset.
- Don't add people to the studio; it is a set without a presenter.
- Don't colour a headline red or green; red and green mean live/alarm and price direction.
- Don't use a second typeface or a rounded box.
- Don't let a graphic move while it holds; only the picture and the ticker move.
- Don't use the channel's wipe more than once per cut, and never as a white flash.
- Don't crowd the frame: one strap, or one board, or one list, plus bug and ticker.

## Pitfalls

- Fit a headline only after its words are in the element, and measure with the panel's padding inside the width (`box-sizing: border-box`); otherwise the fit shrinks it to its minimum.
- A wrapped inline-block is as wide as its measure, not its longest line; size the paper to the words' layout boxes (offsets, not bounding rectangles, so a word mid-slide does not change it).
- A canvas line drawn under a board's semi-opaque background disappears; draw lines on a canvas above the boards, and labels that must sit on the line above that.
- Rendering into a texture that is still bound to a sampler is a feedback loop in WebGL: bind an empty texture to the reflection and picture units while rendering into them.
- The mirrored pass must skip the floor and water and anything below the ground, or the floor reflects itself.
- Specular light on near-black boxes reads as grey sheen; keep matte speculars small.
- The LED wall's panels need their seam faces to show the wall's picture too, or a dark line appears every panel when the camera is close.
- A tall frame shows a lot of ceiling: aim the studio cameras lower in 9:16.
- The city's windows alias at a distance; the facade averages them below a few pixels, so do not shrink the city further.
- The b-roll on the wall and full screen run on the same clock and the same camera move, so the cut at the end of the push lines up.

## Lineage

Inspired by the Broadcast News Package style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
