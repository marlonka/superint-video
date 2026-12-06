# found-footage: art direction

A camcorder tape that someone found. It was recorded at night in an empty building: the lowest levels of an underground car park, the service corridor behind it, the lift lobby in the basement. Nobody is there. A handheld camera walks the aisles under rows of fluorescent tubes, some of them dead and one that will not start, stops in front of what is written on the walls and zooms in to read it. Everything the film says is written in that building or typed into the picture by the camera itself: notices taped to the walls, names and numbers painted on the concrete, an amber display that counts the free spaces, the directory between the lift doors, a chart someone pinned up and ringed in red marker, and the dot lettering of the camcorder's title generator. The tape shows its age: noise that grows when the camera turns up its gain, colour that smears and runs late, a tear at the bottom of the picture, white dropouts, a tracking band, and at the end of every recording the picture tears, rolls and falls into snow. Use it for mystery and horror, game teasers, true-crime openings, urban legends, and anything that should feel found rather than made.

Its neighbours: `ascii-crt` is the screen of a 1980 terminal, where every picture is a character on a grid in green phosphor and nothing is photographed; here the picture is a photographed place with depth, light and surfaces, and the screen is never shown. `security-xray` sees through things by what they are made of, line by line on a belt, with no light and no surfaces; here everything is lit by tubes and seen by its surface, from a moving hand. `thermal-camera` maps temperature to false colour and lays a measuring interface over it; here the colours are the building's own under cold fluorescent light, and the only interface is a camcorder's display that records the time, not a measurement. Take `found-footage` for a story that should feel recorded by someone who was there, `ascii-crt` for computing told as a session at a terminal, `security-xray` for what hides inside things, `thermal-camera` for heat and energy.

This file is the look contract: palette, medium, materials and light, places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a home video tape recorded at night with a consumer camcorder and played back on a worn deck. The picture is soft (about 430 lines of real detail on the short side, a little less across), with the white halo the deck's edge enhancement leaves along every hard edge, colour that bleeds to the right of where it belongs, grain that crawls in short horizontal streaks and blotches of colour noise in the dark. The black is never black (the tape lifts it to about 4 %); bright tubes clip to white with a bloom and drop a faint vertical smear down their column. The bottom 1.5 % of the lines is torn sideways, the top lines lean, and now and then a white dropout streaks across a line. The building is lit only by its tubes and signs: pools of light under the working fittings, darkness between them, a greenish cast, haze into the distance. The camcorder's display sits in the corners in its own white dot letters with a black edge: the blinking red recording dot top left, battery and tape speed top right, the tape counter bottom left, date over time bottom right. Every other word is in the building or in the title generator's dots. A frame fails if it looks like a clean 3D render (no noise, no halo, no smear, crisp edges), if the black is pure black or the tubes do not clip, if a word floats in the picture without being on a wall, a display or the title generator, if a subtitle box appears, if a person, a face or a creature appears, if the space is a yellow-wallpapered office maze, or if the display shows a brand, a model name or a real camera's layout.

## Palette

The colours are the building's own, seen through cold fluorescent light and a cheap camera. Tokens in `kit/theme.css`:

| Token | Hex | Use |
| --- | --- | --- |
| `--black` | `#0b0c0b` | the tape's black, lifted; the page behind the canvas |
| `--tube` | `#e8f2e6` | the tubes' light, a little green |
| `--concrete` | `#6f706b` | concrete under that light |
| `--osd` | `#f2f1ea` | the camcorder's lettering, display and title generator |
| `--rec` | `#e0312a` | the recording dot; the red marker on notices |
| `--accent` | `#f3c632` | the title generator's second colour; marked words on painted signs |
| `--exit` | `#0e8a4a` | exit signs |
| `--led` | `#ffa828` | the car park's amber display |

The building adds its paint: car park bands in blue `#21529c` or teal `#0e6b6f` at 0.95–1.4 m with a white line above, hazard stripes yellow and black round the pillars' feet; the corridor's dado dark green to 1.1 m, cream above, a red guide line on grey linoleum; the lobby's beige walls, terrazzo and brushed-steel doors. The camera's white balance (`wb`, about `[0.9, 1, 0.83]`) casts everything a little green-yellow. Saturation on tape is 0.85. Never add a colour grade on top: the cast comes from the tubes and the camera, the rest from the tape.

## The medium, and how the kit makes it

Two passes make every frame (`kit/tape.js`).

**The camera.** A ray marcher builds the building in metres and films it through a cheap wide lens at 432 px on the short side. Three spaces (`SPACES`): the car park (`carpark`: an aisle between pillar rows at x = ±3.45 m, bays out to the walls at ±8.4 m, ceiling 2.68 m, beams every 7.5 m, batten fittings in three rows every 3.75 m, the bay numbers stencilled on the pillars), the service corridor (`corridor`: 2.5 m wide, 2.6 m high, recessed troffers every 3 m, a door every 6 m on alternating sides) and the lift lobby (`lobby`: 5.6 m wide, two lift doors in the far wall, four ceiling panels). Each fitting along the way is on, off, dimmed or flickering (`lit(k)`), one car park fitting can flicker on its own (`flick`), an exit sign can glow on its surroundings (`glow`), and the camera has a lamp (`lamp`). Light falls off with distance, casts soft shadows, and gets caught in ambient occlusion; the wet patches of the car park floor and the gloss of the corridor's floor and dado mirror the tubes; drops from the ceiling ring out in the puddles (`drips`). The lens has 4.5 % barrel distortion. Exposure (`autoExposure`) follows a target with lag and overshoot and returns the gain that brings up the noise; focus (`focusHunt`) hunts in and out for about a second; the zoom shows its W–T bar while it moves.

**The tape.** The picture is recorded with the overlay (the display and the title generator, `osd.js`) burnt in, then degraded as a deck plays it: luma through five taps 0.85 line apart with the edge-enhancement halo (`+0.55` of the difference to a wider blur), chroma through seven taps 2.4 lines apart and 2.2 lines late, timing jitter per line, flagging in the top 3.5 % and the head-switching tear in the bottom 1.5 %, luma noise `0.05 + 0.13 × gain`, chroma noise `0.03 + 0.1 × gain`, dropouts (`drop`, chance per line), a tracking band (`track`, `trackY`), CCD smear (`smear`), bloom, a soft vignette, scanline modulation of 4.5 %, the black lifted to `0.04 + 0.93 c`. `stopAt(time, out)` ends a recording: a tracking band rips through within 0.18 s, the picture rolls, snow comes up at 0.22 s and black at 0.5–0.7 s.

Signs and displays are decals: painted once into a 2048 px atlas (`signs.js`) and put on a wall at a position, a face and a size in metres (`Tape.decal`). Paper throws a soft shadow; displays and exit signs glow (`emit`). `Tape.decalBox` and `Tape.project` return where a decal lands on screen, through the lens, for actors and ghosts.

## Materials and light

- Concrete is grey-brown with large stains and fine mottling, darker where cars stood; painted lines are worn at the edges.
- Pillars carry their bay number (the level's letter and two digits, each 0.155 m wide) on every face, white on the band colour, stencil bridges visible.
- Paper notices are warm white, printed in black Geist with a black heading bar, taped at the top corners, folded once; the marked words are underlined by hand in red felt pen.
- Painted signs are Jost on a band of paint, worn off in patches; enamel plates are white with dark blue letters.
- The amber display has its unlit LEDs faintly visible, and the camera's shutter catches its multiplexing as a darker band rolling through it.
- Steel is brushed, smudged at hand height and kicked at the foot. Linoleum is speckled and a little glossy.
- The only light comes from tubes (a cold green-white, `TUBE`), exit signs and, when it is switched on, the camera's lamp. Never add a fill light or sky.

## People, places and things

Nobody appears: no person, no face, no hand, no silhouette, no creature, no shadow of one. The emptiness is the subject. The operator is only felt: the step in the walk, the hand's tremor, the turn towards something, the camera put down on the floor. The places are invented and ordinary (Parkdeck Nord, Gang C, Aufzug B), dressed with what such places hold: bay numbers, exit signs, a cashier machine sign, fire-safety notices, a handwritten scrap about a broken light, a leak warning. Nothing from a known web series or game: no endless yellow office, no numbered levels, no entities, no rules about survival.

## Type

- **The display** (`osd`): a 5 × 7 dot matrix drawn for this preset, capitals only, dot pitch 0.44 vmin (4.75 px at 1080), each lit dot with a black edge. The layout is fixed: `● REC` top left (the dot blinks at 1 Hz), battery and `SP` top right, counter `H:MM:SS` bottom left, `DD.MM.YYYY` over `HH:MM:SS` bottom right, the zoom bar bottom centre only while zooming. Keep those corners free for it.
- **The title generator** (`setTitle`, `printTitle`): the same dots, large: up to 1.45 vmin pitch (1.55 in 9:16), centred, at most two lines (three or four in 9:16), white with the accent in `--accent`. It types at 18–20 letters a second. Kickers and sign-offs use 0.5–0.55 vmin.
- **In the building**: Geist 600–800 on notices, the directory and the chart; Jost 500–700 on painted signs and the stencilled numbers; Caveat 700 for handwriting. Text on a notice is set as large as fits; a notice is 0.9 × 0.64 m when it carries the sentence, so it can be read after the zoom.
- Mark accents with `*word*`: on notices and charts they are underlined in red marker, on painted signs and in the title generator they turn yellow, in the directory amber, on the enamel plate red.

## Motion

- Every block is one shot. The camera walks (1 m/s, the step's bob of 3.5 cm at 1.85 Hz, a sway), stops, turns towards what matters and zooms in; or it stands and trembles. Moves ease in and out; walks slow down to a stop.
- Exposure hunts after every change of light, focus hunts once after a zoom (0.9–1 s), the zoom bar shows only while zooming.
- Light is the medium's own motion: a tube that will not start, a tube that hiccups once, tubes going out one after another, a display counting, the lamp beside the next floor lighting up, a lift lantern lighting.
- The title generator types; the display ticks (counter and clock advance with the clip time).
- Exits: set `out` and the recording stops (`stopAt`). Never fade to black otherwise.
- Safety: no full-frame flashing. Only far fittings or a single fitting (`flick`) flicker; a tube that lights most of the frame may dip once, never strobe. At most 2.5 full-frame flashes a second, and normally none.

## Blocks

| Block | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The walk down the car park aisle; the title typed in by the title generator, a kicker above it. | `kicker`, `title`, `out` |
| `blocks/statement.html` | A notice taped to the wall where the service corridor ends; the camera walks up to it under dead tubes and zooms in; the one working tube hiccups once. | `kicker` (heading bar), `text`, `out` |
| `blocks/number.html` | The car park's amber display at the end of an aisle counts up to the number; the label on the enamel plate under it. | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | The directory between the lift doors in the basement lobby; on every beat the lamp of the next row lights and the floor indicators count; the lantern lights when the lift arrives. | `kicker`, `caption`, `step1`–`step4`, `beat`, `out` |
| `blocks/chart.html` | A printed bar chart taped to the corridor wall, its bar ringed in red marker; the camera turns from the corridor to it and zooms in. | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | The lowest car park level; a slow pan past a pillar to its name painted on the side wall, then a zoom; drips ring out in the puddles, one tube will not start; the kicker typed in top left. | `kicker`, `name`, `detail`, `out` |
| `blocks/lights.html` | Signature. A long corridor; on every beat the farthest tube goes out, towards the camera, while the words of the line appear in the title generator; the exposure opens up into noise; the exit sign stays lit; then the camera's lamp comes on. | `line`, `beat`, `out` |
| `blocks/outro.html` | The camera has been put down on the car park floor and keeps recording, tilted; the title generator types the last line and the sign-off; the battery blinks low; at `out` the tape stops. | `kicker`, `line`, `sign`, `out` |

Every block returns actors for its words (projected through the lens from their decals), lays transparent ghosts over them for Studio, works at 16:9, 9:16 and 1:1, and starts on a full picture at frame 0.

## Kit

| File | What it gives |
| --- | --- |
| `kit/tape.js` | `Tape` (`begin`, `decal`, `decalBox`, `project`, `print`, `og` the overlay canvas, `u`, `F`, `safe`), `SPACES`, `handheld`, `autoExposure`, `focusHunt`, `flicker`, `stopAt`, `ramp`, `E`, `lerp`, `clamp`, `rng`, `wobble`, `cached`. |
| `kit/osd.js` | The 5 × 7 glyphs (`chars`, `glyphRows`, `dots`, `dotsWide`), the display (`osd`), the title generator (`setTitle`, `printTitle`), `runs`, `plain`, `ghost`, `actor`. |
| `kit/signs.js` | The atlas (`alloc`, `stencils`), `fitText`, `notice`, `painted`, `exitSign`, `scrap`, `chartSheet`, `ledDisplay`, `segments`, `directory`, `liftButtons`, `lantern`. |
| `kit/kit.js` | `fontsReady`, `color`, the shared review helpers. |
| `kit/theme.css` | Tokens, the canvas, the ghosts. |

To build a new scene: make one `Tape` per format inside `cached`, paint the signs once, then per frame call `begin` with the space, the camera (`handheld` for the hand) and the lights, put the decals up, draw the display and any title on `Tp.og`, and `print` with the gain from `autoExposure` and `...stopAt(time, out)`.

## Don't

- Don't use the name, the levels, the yellow wallpaper, the carpet or the creatures of any known web series about endless rooms, and no "rules" lists that imitate one.
- Don't show a brand, a model or a format name on the display or anywhere else, and don't copy the display layout of a real camcorder; the one in `osd.js` is invented.
- Don't show people, faces, hands, bodies, blood or creatures.
- Don't put words in subtitle boxes or floating captions; write them on the wall or type them with the title generator.
- Don't add film grain, scratches or a gate weave: this is tape, not film. Don't letterbox or pillarbox the picture.
- Don't strobe. Never flicker a tube that lights most of the frame.
- Don't stack the medium's tricks in every block: one move, one light event and one exit per shot.
- Don't place text in the four corners; the display lives there.

## Pitfalls

- Shadow rays aimed at the tube's own position grazed the ceiling and drew rings round every fitting. The rays stop 0.35 m short of the light, the ceiling takes no shadows, and the frame is dithered.
- Satin paint with even a little gloss mirrored the lit troffer as a sharp grey trapezoid at the top corners of the frame. The upper walls are matt; only floors, the dado and steel reflect.
- Concrete noise sampled on the floor's axes smeared into rings on walls facing along the aisle. Every wall samples its own axes.
- Bay numbers wider than the pillar wrapped round its corner and read twice; three digits of 0.155 m fit a 0.52 m face.
- A sign atlas filled by a plain shelf packer ran out when a large chart came after small signs. The packer now fills earlier shelves; allocate big regions first anyway.
- A dying tube over the camera strobed the whole frame. Near tubes dip once; only far fittings flicker, and `flick` flickers a single fitting.
- At 5 × 7 the umlaut dots fused with the A into horns. The dots sit on the top row with an empty row under them.
- The pillar digits came out mirrored until the face's tangent was taken from its normal, not from the axis.
- Long sentences on a side wall stay unreadable at an angle. Put the sentence frontal (the corridor's end wall) and use side walls for charts and short notes.
- `autoExposure` integrates from t = −1, so frame 0 starts settled; a target that jumps at t = 0 makes the first frames hunt.

## Lineage

Inspired by the Liminal Found Footage style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
