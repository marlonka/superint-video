# circuit-board: art direction

A printed circuit board filmed close, like a macro shot on a dark bench. The board is the page. Every word is printed on it: lettering in white silkscreen, the word that matters in exposed gold, a number on a red seven-segment display soldered to the board, a chart as rows of LEDs, a place as a map built from copper. Current is light that runs under the green mask along the copper. The board is made the way a real one is: copper under a translucent green solder mask that drapes over every trace and is greener where copper lies beneath it, the glass-fibre weave of the laminate showing through where there is none, gold and tinned pads where the mask is open, plated vias and mounting holes, and parts of our own that stand on it and throw soft shadows: moulded chips with invented markings, chip resistors and capacitors, an electrolytic can, a crystal, an inductor, a blue screw terminal, LEDs. Data lays out the board: a router that only knows 0°, 45° and 90° places the traces from what the scene says, so a share is a trace as wide as its share and a bar is as many LEDs as its value. Use it for electricity and energy, electronics and computing, how a device works inside, the path data takes through a system, networks, supply and infrastructure, and any subject that can be told as a flow from a source to where it is used.

Its neighbours: `blueprint` draws a machine as white lines on blue paper, flat; here the board is a physical object under a lens, with materials, depth of field and studio light. `hologram-hud` floats translucent panels in the air; here nothing floats, every word and number is printed on the board or soldered to it. `transit-map` is a flat diagram of coloured lines; here the lines are copper with current in them, and even a map is a circuit filmed at an angle. `teardown` takes a device apart along its axes; here the board stays whole and is the stage, and nothing is labelled from outside. Take `circuit-board` when the film is about how something flows, splits, is switched or arrives.

This file is the look contract: palette, medium, light, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a macro photograph of a real board that is switched on. The camera looks down at the board from 50° to 65°, close, so the near and far parts of the board fall out of focus while the words are sharp. The words stand on a plaque: a rounded field kept clear of the copper pour, where the mask lies on bare laminate and is nearly black-green (`#0e3318`) with the weave just visible. Around the plaque the pour fills the board in a greener tone (`#15491a`), cleared in a thin gap round every trace and pad, and a hairline trace rings the plaque. Silkscreen is a matte off-white ink (`#eef0e8`) with a slight relief; the accent word is bare gold (`#e2b25a`) that catches the light. A strip softbox above the far side of the board lays one band of sheen across the glossy mask, above the words and never on them; the key light comes low from the upper left, so parts throw short soft shadows to the lower right. Current is a warm white core (`#fff0c4`) in an amber halo, running along its traces under the mask; behind the plaque a large chip takes in sixteen lanes of streaming data. A frame fails if a word is not printed on the board (floating type, visible HTML, a label stuck on a part), if the mask is a flat colour without relief or weave, if a trace turns at an angle other than 45° or 90° or crosses another on its layer, if a part carries a real maker's name, logo or part number, if the light glows over the board instead of in its traces, if the sheen lies across the words, if anything blinks, or if a flash lights most of the frame.

## Palette

The board is green and dark; the light is warm; the only other colours are the red of the display and the LEDs and the blue of the terminal. Tokens in `kit/theme.css` (the renderer's own constants are `look` and `light` in `kit/board.js`):

| Token | Hex | Use |
| --- | --- | --- |
| `--bench` | `#07090a` | the dark mat under the board; the film's background |
| `--mask` | `#0e3318` | the mask over bare laminate: the plaque under the words |
| `--mask-copper` | `#15491a` | the mask over the copper pour, greener |
| `--silk` | `#eef0e8` | silkscreen: lettering, outlines, designators, the map's lines |
| `--gold` | `#e2b25a` | exposed gold: pads, the accent word, test points, rings |
| `--tin` | `#b9bbbd` | tinned pads and leads, a village's houses |
| `--current` | `#fff0c4` | the core of the light in a trace |
| `--glow` | `#ffba5c` | the amber halo round it |
| `--led` | `#ff5a2a` | indicator LEDs; the display's segments burn `#ff3d1c` on `#2a0b07` |

Chip bodies are black epoxy (`#121314`) with etched markings a little lighter; chip resistors white ceramic with a black top; capacitors tan; inductors dark ferrite; the screw terminal blue (`#1f58b8`) with steel screws; the electrolytic can aluminium in a dark sleeve. The board's cut edges show the pale laminate (`#b9b48a`).

## The medium, and how the kit makes it

`kit/board.js` is a WebGL2 renderer for one board on a bench. A scene draws the board's layers in millimetres with Canvas2D (copper; the mask's openings in gold and tin; silkscreen; drill holes; the parts' shadows) and a reveal map; the kit packs them into two textures at 11 to 14 px/mm. One full-screen pass finds the board under each pixel and builds it from the bottom up: the weave of the laminate (0.46 mm pitch, fading out where it would shimmer), copper under the mask, the mask's slope at every copper edge (taken from the blurred copper and turned into relief), gold and tin as metals, silkscreen with a little relief of its own, holes through to the bench, and a clear coat that mirrors the studio: a dark room, one long strip softbox and a dim bounce overhead. Parts (`kit/parts.js`) are meshes with their own materials under the same light; their markings and the display's face come from a texture atlas. Then a distance pass gives depth of field (a gather blur scaled to the frame), bloom and the grade with its vignette (`kit/gl.js`).

Current is a light map of its own (Canvas2D at 6 to 8 px/mm, drawn additively): each frame `current()` draws a front that runs along a path at its speed, a steady glow behind it and pulses that travel on. The board adds the light under the mask, so silkscreen covers it. LEDs are emitters: an LED lights at its own moment or from one of sixteen slots that a scene sets each frame. Everything is a pure function of time; nothing accumulates between frames.

The reveal map is how things appear without redrawing the board: each texel holds the moment (in 1/25 s) at which it is printed, so lettering prints word by word, a hairline draws itself along its length and a trace routes itself in. A word's moment is usually the moment the current under it passes.

The camera (`kit/shot.js`) frames the plaque by iteration (`fit()`), then over ten seconds glides one or two millimetres and pushes in by about 5 %. The focus lies on what is being read and follows the current along a chain. The softbox's sheen is placed where the frame shows the board just above the plaque and creeps slowly towards the lens. The field of view is 0.5 rad in 16:9, 0.8 in 9:16 and 0.62 in 1:1; boards are larger than the view, so the frame's edges are board, with the bench only beyond the far edge.

## Copper and light

- Signal traces are 0.25–0.7 mm, power traces and shares up to 13 mm, vias 0.6–0.9 mm rings. The router (`route()`) runs straight, one 45° run, straight again; buses keep a fixed pitch and fan out to their pins (`fan()`). Where two paths would cross, one dives through a via and comes up on the far side.
- The current's front is the brightest thing on it; behind it the trace glows at 0.12–0.22 of the core, and pulses follow every 9–40 mm. It runs fast under words (210 mm/s in the statement), at 60–90 mm/s along chains and splits, at 10–12 mm/s in a river. The backdrop's data is already streaming when the shot opens.
- Wide traces carry their pulses as bands straight across; a halo never spills more than 1.4 mm past the copper.
- One hot centre per frame: where the current arrives, or a lit display. Everything else glows less. `spot()` marks an arrival: a pad, a ring, a test point, an LED's spill.
- No flash lights most of the frame. The brightest things are small, a front or an LED; the display counts but never blinks.

## People, places and things

The board has no people. Its things are parts and the board itself. A chip stands for a processor, a converter or a step (`chip()`: QFP, SOIC or QFN, with an invented two-line marking such as `OKTA·48 / SV 2648`); resistors and capacitors carry three-character codes; there are an electrolytic can, a crystal marked with its frequency, an inductor, a pin header, a blue screw terminal where power comes in, LEDs for anything that is on, and a seven-segment display for a number (`display()` with `digits()`). A place becomes a map drawn in copper: a river and a hatched lake under the mask, a canal to the place, power lines as traces that dive through vias to cross the water, villages as gold test points with tinned houses round them, the place itself a plated ring with its LED, grid references, a north arrow and a scale bar in silkscreen. Every board carries the furniture of a real one (`finish()`, `furnish()`): mounting holes ringed with vias, fiducials, a board marking `SV·PCB-01 REV A`, small passives with their stubs and vias. Markings, designators and codes are invented; there is no real maker, logo or part number anywhere.

## Type

- All lettering is printed on the board: Jost 700 for titles and headings, Jost 500 for sentences and labels, JetBrains Mono 700 for kickers, values, designators, codes and grid references. Both come from the tool's own font library.
- Accent: `*word*` is printed in exposed gold instead of silkscreen. Never a second ink, never an inked underline (traces do the underlining).
- Sizes in board millimetres, the cap height about 0.7 of the size: titles 11.5–16, a statement 10.5–11.5, the display's cells 32 tall, headings and captions 9–11, a place's name 12–12.5, step and chart labels 5.2–7.4, small captions 4.4–5.4, kickers 4 in capitals tracked 0.2 em, values beside bars 5.4 in mono, designators 0.75–1.2. The plaque fills 65–90 % of the frame's width.
- `letter()` fits a text to a width in a given number of lines, shrinking it if it must; `balance` breaks it into lines of like length, so a heading never leaves one word alone.
- Words print one at a time, 0.03–0.1 s apart, the kicker first; under a statement or a title each word prints as the current passes beneath it.
- Studio edits the words through transparent HTML stand-ins (`.proxy`) laid over the printed letters; what is seen is always the board.

## Motion

- The current is the motion. It comes in from the board's edge or a terminal, runs through the parts, and things happen where it arrives: words print, an LED lights, the display counts, a test point glows.
- Things appear by being printed, routed or lit, never by moving: no part slides in, no word scales up.
- The camera glides and pushes in slowly; the focus moves with the current; on the exit it pulls back by 12 % and lifts.
- Exits (`out`): the power goes. The current stops, the glow fades over 0.9 s and the grade darkens. The outro switches its LEDs off one by one.
- Nothing blinks. LEDs switch on and stay on; nothing brightens more than once a second, never as a strobe.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | The title prints in silkscreen as the current runs under it towards a large chip fed by sixteen lanes; the chip's row of status LEDs lights; the accent word is gold | `kicker`, `title`, `subtitle`, `out` |
| `blocks/statement.html` | One sentence large on the plaque, each line underlined by a trace from a screw terminal; the current prints each word as it passes and lights an LED at the line's end | `kicker`, `text`, `out` |
| `blocks/number.html` | A red seven-segment display on the board counts up to the value; the unit in gold beside it (under it in 9:16), the label printed below | `kicker`, `value`, `unit`, `label`, `out` |
| `blocks/steps.html` | Chips in a row (a column in 9:16 and 1:1) linked by three-trace buses; the current runs from chip to chip, each lights its LED and prints its step | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/chart.html` | Each bar is a row of LEDs as many as its value asks for, lighting one after another; labels and values in silkscreen | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `out` |
| `blocks/split.html` | The signature: one trace from the terminal carries the whole; each share leaves it at 45°, as wide as its share, and runs to its value (a trunk running down in 9:16 and 1:1) | `kicker`, `caption`, `source`, `labels`, `values`, `unit`, `decimals`, `out` |
| `blocks/place.html` | The place as a map in copper: water comes down a canal to the place's ring, it lights, power runs out to the villages; the name stands in the map's free quarter (under the map in 9:16) | `kicker`, `place`, `caption`, `scale`, `out` |
| `blocks/outro.html` | Closing words over a row of status LEDs; at `down` they go out one by one, the board powers down and the camera lifts | `kicker`, `title`, `note`, `down` |

Every block lays itself out for 16:9, 9:16 and 1:1, returns actors for its words, and leaves through `out` (the outro through `down`).

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/board.js` | `Board`: `build(key, spec)`, `render({ time, reveal, power, grade })`, `lightCanvas()`, `project()`, `unproject()`, the camera, the studio light, the LED slots `emit` |
| `kit/parts.js` | `makeParts(L)`: `chip`, `passive`, `ecap`, `led`, `header`, `display`, `terminal`, `inductor`, `crystal`, `via`, `fiducial`, `hole` |
| `kit/route.js` | the router and the current: `route`, `join`, `offset`, `length`, `sub`, `at`, `trace`, `current`, `spot` |
| `kit/pcb.js` | `letter()`, `moment()`, `revealRect()`, `revealPath()`, `strokeIn()`, `rrect()`, `grow()`, `furnish()`, `screenBox()`, `proxy()`, `actorOf()`, `orbit()`, `fit()`, `fan()`, `bus()`, `row()`, `exitOf()`, `frameOf()`, `pick()`, `rng()` |
| `kit/shot.js` | `stage()` one board per layout, `shoot()` the camera with its focus and sheen, `backdrop()` the large chip and its lanes, `finish()` holes, fiducials, marking and small parts, `stream()` the backdrop's data |
| `kit/display.js` | `parseNumber()`, `cells()`, `digits()` for the seven-segment face |
| `kit/gl.js` | WebGL2 helpers and `Post`: depth of field, bloom, grade |
| `kit/m.js` | vectors, matrices, colour (`lin()`), easing |
| `kit/kit.js` | shared helpers and `fontsReady` |
| `kit/theme.css` | tokens, the canvas, the proxies |

A new scene: `const film = stage(canvas)`; in `render`, `const B = film(ctx, key, () => design(F, props))`, where `design` returns `{ spec, info, D }` and `spec().draw(L)` draws the layers with `makeParts(L)`, `letter()` and the router and returns the parts; then `shoot(B, { frame, cam, time, out, focus })`, draw the current into `B.lightCanvas()`, call `B.render({ time, power, grade })`, and place the proxies and actors with `screenBox()`.

## Don't

- Don't show a word that isn't printed on the board, and don't stick labels on parts or float captions over the picture.
- Don't route at any angle but 0°, 45° and 90°, and don't cross traces on one layer: one of them dives through a via.
- Don't copy a part: no real maker, logo or part number, no recognisable product's board. Invent every marking.
- Don't make the board glow: light lives in the traces, the LEDs and the display.
- Don't animate by moving parts or scaling words: print them, light them, route them.
- Don't add an ink colour: the accent is gold because gold is a finish the board really has.
- Don't blink LEDs or flash the display. Switch them on, and off once at the end.
- Don't let the sheen lie across the words.

## Pitfalls

- The light map is drawn additively and uploaded with premultiplied alpha; without it a soft halo turns into wide pale bands.
- The atlas for markings is 4096 × 2048 at up to 40 px/mm and throws when it is full; long markings on many chips fill it fast.
- A path with a repeated point has a segment of no length, and `at()` and `current()` turn it into NaN: the trace stays dark. `route()` drops such runs; build hand-made paths with `join()`.
- `fit()` frames the plaque only. A plaque much wider than the frame leaves board above and below, which is fine; framing the far chip as well pulls the camera back to the bench.
- `shoot()` puts the sheen where the frame shows the board at `sheenY` from the top (0.1). Where the heading sits high in the frame (a map, a column of steps), use 0.03.
- The pour is cleared by `clear` mm round every copper shape drawn in `draw`; anything drawn in `after` touches the pour.
- An LED's own moment is counted in 1/25 s and stops at 255 (10.2 s); for later events drive it from a slot.
- The focus follows the current down a column; with a wide aperture the heading at the top goes soft. Columns use a smaller aperture (20).

## Lineage

Inspired by the Circuit Board style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
