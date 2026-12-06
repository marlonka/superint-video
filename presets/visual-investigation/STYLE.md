# visual-investigation: art direction

A reconstruction desk at night. One event, a few seconds long, was filmed by several devices that happened to be there: a security camera on a wall, a phone on a balcony, a dashcam in a passing taxi, a door camera, sometimes a drone. Each one saw it from its own place, through its own lens, at its own frame rate, with its own clock running a little wrong. The film puts their pictures side by side on a dark desk, sets every clock to one shared time, stops the footage at the moment that matters, draws on it, and carries what each picture shows onto an overhead plan of the place, where the lines of sight of all the cameras meet at one spot. The footage, the place and the plan are all made in code from one invented town square, so the pictures and the map always agree.

Beside its neighbours: `satellite-briefing` looks straight down from orbit at one flat plate and marks it in yellow; here the pictures are taken at street level by ordinary devices, there are always several of them, and they only count once they agree on the clock and on the plan. `halftone-dossier` prints a paper case file in dots; nothing here is paper, everything is a screen, a frame or a line drawn over footage. `found-footage` is one camcorder tape left as it was; here footage is evidence, cut into stills, filmstrips and freezes, with the desk's graphics on top. `white-model` shows a white plaster model under a projector; the town here is lit, lived in and filmed at night, and the plan is a measured drawing, not a model. `editorial-data` draws charts on warm paper; the one chart here is a source's sound track on the dark desk. `radar-documentary` watches one scope; this look always has many cameras and one clock.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a reconstruction: every picture comes from a device you can name (a lettered tag in its colour, its kind and its place), looks like that device (its lens, grain, frame rate and burned-in clock), and sits in a frame drawn in its colour; the shared clock stands at the top right with what it means (`Synchronzeit`, `Standbild`, `Ereignis`, `Bezugspunkt`); every claim is marked on a picture or on the plan, in red, exactly where it is; and nothing on the screen is decoration. A frame that shows a picture without saying whose it is and when it was taken is a defect.

The reference style fell short in ways this one must not repeat: its footage was borrowed archive film, so nothing tied the pictures to a place; its convergence was asserted by dotted leader lines, not drawn from camera positions; it showed no shared clock, so "when" was never on screen; its annotation was a circle and a box with no measure of doubt; its compositions left large dead fields of black; and its small grey mono type was hard to read. Test every frame against that list.

## Palette

Tokens in `kit/theme.css` (and `C` in `kit/desk.js` for the canvas):

| Token | Value | Role |
| --- | --- | --- |
| `--desk` | `#0a0c0f` | The ground: the desk at night; the film's `background`. |
| `--panel`, `--panel-2` | `#12151a`, `#191d23` | Panels: plan, timeline tracks, cards. |
| `--rule` | `#2b3139` | Hairlines, frames before their colour, gridlines. |
| `--ink` | `#eceef0` | Headlines, readings, values. |
| `--mute` | `#8e97a2` | Second lines, units, labels, the words before the clock. |
| `--faint` | `#4d5560` | Ticks, axes, what is uncertain. |
| `--find` | `#ff4438` | The finding: the moment, the spot, the match, the accent word, the kicker's square. Nothing else is red. |
| `--src-a` … `--src-e` | `#f2b233` amber, `#4cc3d9` cyan, `#9ad14b` lime, `#c49bff` violet, `#ff8fb1` pink | The sources A to E. A source keeps its colour on its frame, tag, plan wedge, sightline, timeline track and waveform. |

Colour inside the footage belongs to the footage: sodium lamps, lit windows, cars, the flash. The desk never tints it.

## The medium, and how the kit makes it

The medium is footage from devices, put on one clock and one plan.

- **One world, many cameras.** `kit/site.js` builds the square in metres: houses of four to six storeys with shops and lit windows, a ring road with parked and passing cars, a paved square with lindens, lamps, a fountain, a kiosk with a utility cabinet beside it and a tram stop, side streets leading away. People walk their own paths. At the event (world time 0) a flash and a bang go off at the spot (`at`), sparks fly, smoke drifts east, people stop and turn, the nearest walk away. `kit/engine.js` films that one world from several cameras into rectangles of one WebGL frame; outside the rectangles the canvas stays clear and the desk shows.
- **Each device looks like itself** (`LOOKS` in `kit/cams.js`):

| Kind | Picture | Frames per second | Burned in |
| --- | --- | --- | --- |
| `cctv` (A) | Grey, contrasty, soft, coarse pixels, interlace lines, slight barrel | 6.25 | `CAM 02` top left, its clock bottom left |
| `phone` (B) | Colour, sharpened, a little noise, held by hand with a jolt at the bang | 30 | nothing |
| `dash` (C) | Washed colour, a wide bent lens with dark corners, rides the taxi | 30 | its clock and the speed, bottom centre |
| `door` (D) | A fisheye looking down, cold and noisy, black outside the lens circle | 15 | its clock top right |
| `drone` (E) | Clean colour from above or at a slant | 30 | its clock and `ALT 46 M` |

- **Every device keeps its own time.** Each source has a clock error (A −2.6 s, B 0, C +1.4 s, D −0.8 s, E +3.1 s by default). Its burned-in clock shows its own time; the header shows the shared time. The `sync` block slides the tracks by the errors until every flash stands on one red line.
- **The light comes from the clock.** The `clock` prop ("21:47:09") sets the hour: day, blue hour or night, with street lamps, lit windows and automatic exposure to match.
- **Grain is stable.** Noise draws a new pattern 12 times a second, never per frame, and a camera holds each picture for its own frame time, so the CCTV steps visibly at 6.25 pictures a second.
- **The plan is the same place.** `kit/plan.js` draws the overhead plan from the site's own layout: carriageway, pavements, the square's paving grid, houses with their roofs and short shadows, trees, things, every camera with its field of view, sightlines, measuring tapes, a scale bar and a north arrow. A camera's wedge on the plan is the camera that films the frame beside it.

## Shapes, line and light

- **Frames** are hairlines in the source's colour (1 px at 1080p), at 55 % of the colour, with full-colour corner ticks 1.3 vmin long and 2 px wide; they draw themselves on clockwise from the top left.
- **Tags** are a square chip in the source's colour with its letter in desk-black Chivo Mono 700, then the kind in ink and the place in mute after a `·`.
- **Annotation** is a bracket of four corners 2.5 px wide with a dark halo, closing in from a wider box onto what it marks and following it from frame to frame; a ring drawn by hand in red, a little out of round, overshooting its start by a sixth; a red vertical mark across a frame where the flash is; a crosshair for a point on the plan.
- **Sightlines** are 0.3 vmin wide in the source's colour, run from the camera through the point it saw and on past it, and carry their uncertainty as a pale wedge of ± the reading error. Where they cross, small dots mark each crossing; pairs that meet at less than 20° are left out; the red ring is drawn round the patch of crossings, never round a single point.
- **Insets** (a loupe) are a narrower camera, not an enlargement: they show more pixels of the same device, with its grain.
- **Light** inside the footage is physical: sodium lamps and windows by night, the sun by day, the flash as one short burst that decays in a fifth of a second. The desk itself has no light, no glow and no gradient; only footage glows.
- **The desk** carries a survey grid of small crosses every 8 vmin at 7.5 % white, left out under every panel, table and frame.
- **Flashes:** a flash that lights most of a picture happens once per event and never more than once a second. Never a strobe.

## People, places and things

- The place is invented and named in German (`Lindenplatz` by default, `where` prop); its shops have no names and no logos. Never a real place, event, person, company or brand. Every credit line says the pictures and data are examples made in code.
- People are small figures in the footage, the way devices see them: a few pixels to a few dozen tall, in coats of muted colours, one in a red jacket for the bracket to follow. They walk, stop, turn to the flash and step away. No faces, no close-ups, no recognisable person.
- Cars, the taxi, the tram stop, the kiosk and the cabinet are plain shapes with lights where real ones have them. No brand marks, no number plates that could be read.
- The event is a fault in a utility cabinet by default: a flash, a bang, sparks, smoke. Nothing in the look shows injury or violence.

## Type

- **Chivo 800** for headlines: 4.3–4.7 vmin in 16:9 (46–51 px at 1080p), 5.2–6.2 vmin in 9:16, 3.9–4.4 vmin in 1:1; line height 1.02, tracking −0.022 em, balanced lines. The accent word (`*word*`) is red.
- **Chivo 400** for what a number or a step means (2.3–3.6 vmin, line height 1.28), **Chivo 700** for the label of a finding (red, with a dark halo on the plan, in a dark box with a red left edge on footage).
- **Chivo Mono 500** for everything a machine would write: tags, clocks, readings, rulers, the record of the finding; **Chivo Mono 700** for what a device burns into its picture, white with a black offset shadow.
- The kicker is spaced mono capitals (1.62 vmin in 16:9, 1.95 vmin elsewhere) after a small red square; the header clock is mono with tabular figures and the word before it in spaced mute capitals.
- Times are written `21:47:09` (tenths after a comma: `21:47:09,2`), distances `32 m`, bearings `143°`, the error `±0,7 m`, minus as `−`. German decimal commas throughout.
- At most one headline and one finding label per frame. No paragraphs on screen; the record in the outro has at most four lines.

## Motion

- **Frames** draw on clockwise from the top left in about 0.7 s, then their corner ticks; **footage** wipes in from the left inside its frame (0.55 s, `inOutCubic`) and leaves by wiping on to the right.
- **Tags** land as a chip that grows from its centre line, then type on a character at a time.
- **Headlines** rise word by word, 0.28 em over 0.5 s, 0.045 s apart; they leave by lifting 0.2 em and fading, word by word.
- **Rings** are drawn by hand in 0.6–0.8 s; **brackets** close in with `outCubic`; **sightlines** draw from the camera at an even pace, one source after another, and their uncertainty wedge follows.
- **Numbers** count with the tape that measures them; on the exit the tape draws back and the number holds.
- **The freeze** is the medium's own beat: the picture stops on a frame, turns most of the way to grey and a little darker within 0.45 s, and the annotation lands on the still frame. Footage that is not frozen runs at its device's frame rate.
- **The camera** on the place moves like a drone: a slow orbit (0.045 rad, about 2.6°, a second) and a slow descent of 0.3 m a second. Plans push in by at most 5 %.
- **Every block has an exit** through its `out` prop: from that second everything leaves in 0.55 s (the outro in 0.9 s) by the same paths it came, in reverse order.
- Every animated value comes from the clip's `time`. No CSS animations, no `Math.random()`, no state carried between frames.

## Blocks

Copy a block into `scenes/` under a meaningful name and set its props. Every block works at 16:9, 9:16 and 1:1, takes the shared `clock`, and has an `out` prop for its exit. Sources are given as `A Überwachungskamera · Apotheke, Nordseite | B Handyvideo · Balkon, Ostseite`: the letter picks the camera (place, look, colour, clock error), the words are its label.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Opening: the question, a wall of the sources running, a ruler of the shared clock with the moment marked | `kicker`, `title`, `sub`, `sources`, `clock`, `mark`, `t0` |
| `blocks/statement.html` | One sentence over one source stopped at the moment: ring on the flash, bracket following a person, loupe | `text`, `source`, `mark`, `who`, `follow`, `freeze`, `loupe` |
| `blocks/number.html` | A distance measured on the plan between two cameras or spots, counting with the tape | `value` (0 = measured), `unit`, `label`, `from`, `to`, `where` |
| `blocks/steps.html` | A chronology on the shared clock: up to six moments, each with its source's picture from then | `text`, `steps` (`hh:mm:ss · letter · what`) |
| `blocks/sync.html` | The timeline of sources: filmstrips and waveforms sliding onto one clock | `text`, `sources`, `offsets`, `mark` |
| `blocks/sightlines.html` | Signature: every source frozen at the moment, its bearing on the plan, the lines meeting at the spot, with the log of bearings | `text`, `found`, `sources`, `at`, `err` |
| `blocks/chart.html` | A source's sound level over time, the peak ringed, the source playing beside it | `text`, `source`, `values`, `start`, `step`, `unit`, `peak` |
| `blocks/place.html` | The place itself: a drone orbit of the square with every camera as a pyramid of what it saw, and the spot | `text`, `found`, `sources`, `at`, `t0`, `orbit` |
| `blocks/outro.html` | The result: the plan with all lines and the ring, the record, the credit line | `text`, `facts` (`Key: value \| …`), `credit`, `sources`, `at` |

Moving `at` moves the event: the flash appears there in every picture, the sightlines meet there, the tape measures to it. Changing `clock` changes the light. Changing `offsets` changes how far each track has to slide.

## Kit

| File | What it gives |
| --- | --- |
| `kit/site.js` | `Site` (the square at world time t: people, cars, the taxi, lamps, the event), `SPOTS`, `hourLight`, `buildPlan`, `taxiAt` |
| `kit/cams.js` | `SOURCES` A–E, `LOOKS` per device, `parseSources`, `cameraOf` (hand shake, the taxi's ride), `clockText`, `hourOf`, `bearing` |
| `kit/film.js` | `world` (engine and site per frame size), `film` (one source into a rect at its own frame rate), `ownClock`, `Stills` (cached stills for filmstrips) |
| `kit/engine.js`, `kit/shaders.js`, `kit/geo.js`, `kit/m.js` | The WebGL2 renderer: several views per frame, each with its look (exposure, grade, grey, noise, interlace, barrel lens, softness, coarse pixels, freeze, clip for wipes) |
| `kit/plan.js` | `drawPlan`, `drawCamera`, `drawSightline`, `drawMeasure`, `drawScale`, `drawNorth`, `fitView`, `toPx` |
| `kit/desk.js` | `frameOf` (margins and units per format), `header`, `headline`, `fade`, `Ink` (grid, frame, tag, osd, bracket, ring, cross, vmark, line, label, chip, ruler), numbers in German |
| `kit/kit.js` | The style-neutral helpers every preset shares; `fontsReady` waits for Chivo and Chivo Mono |
| `kit/theme.css` | Tokens, faces, the header, headline, tag, finding, number, step and record styles |

To film a new source, add an entry to `SOURCES` with its place, look, colour and clock error; to film a new view of the square, give `film()` a camera of your own. A block that films reads the site with `site.set({hour, at, event})` and ends every frame with `E.end()`.

## Don't

- Real footage, photographs or recreations of real events, places, people, companies or broadcasters; nothing a viewer could take for a real investigation unit or programme.
- Footage without a source tag and a clock, or a source whose colour changes between panel, plan and timeline.
- Red for anything but the finding: no red sources, no red decoration, no red warnings.
- Leader lines from pictures to the plan that no geometry supports; every line on the plan comes from a camera's position.
- A ring round a point the lines do not reach, or a claimed accuracy the crossings do not show.
- Filters on the desk: no glow, blur, vignette, scanlines or grain outside the footage.
- More than one flash a second, or a flash that repeats as a strobe.
- Faces, injuries, blood or weapons.

## Pitfalls

- **A camera filming its own car:** the dashcam sat inside the taxi's body and saw its roof. A source riding a vehicle hides that vehicle (`site.update(t, {self})`).
- **Exposure by day:** a look tuned for night burned out at noon. Exposure is scaled by the site's light (`site.exposure`), so the same look works at any hour.
- **Collisions on rulers:** time labels at round seconds ran into each other and over the ends. Rulers clamp labels inside their ends and skip any that would overlap.
- **Layout before the headline:** in 1:1 a two-line headline ran into the timeline's ruler. Lay out and measure the headline first, then place the content under it.
- **Tags inside rows:** in the square chronology each card's tag sat on the card above. A row holds its tag and its card together.
- **Near-parallel bearings:** two cameras looking the same way crossed far from the spot and blew the error up tenfold. Crossings under 20° are left out.
- **A loupe on the subject:** the inset covered the person it enlarged and the device's clock. It goes in the lower corner away from the subject, and the burned-in text is cut round it.
- **Inherited capitals:** a unit inside a clock span came out as `DB`. Units set `text-transform: none`.
- **A number counting down on the exit:** the number followed the tape back to zero. The number holds; only the tape withdraws.
- **Arrows that point both ways:** an equilateral arrowhead on the frame edge read as pointing inward. Edge arrows are slender, with a notch.
- **Stale pictures:** a heavy WebGL frame was captured before it finished. Every frame that films ends with `E.end()`.
- **Off-frame cameras:** in 9:16 and 1:1 the drone's view could not hold all cameras. Cameras outside the picture get an arrow on the frame's edge pointing to them, with their tag.
- **Reserved words in shaders:** `patch`, `sample`, `filter` and `input` broke the shader compile on this GL; and `smoothstep(a, b, x)` needs a < b.

## Lineage

Inspired by the Visual Investigation style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
