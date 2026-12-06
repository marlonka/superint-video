# oscilloscope: art direction

An analogue two-channel oscilloscope on a desk, seen from close in front. Everything the film shows is drawn by its electron beam on the green phosphor behind an etched glass graticule: the words, the numbers, the waves, and people, places and things as lines. The beam is bright where it moves slowly and faint where it races, it rests in bright beads at the ends of strokes, and what it drew a moment ago lingers in a yellow-green afterglow. Around the screen stands the instrument: a blue-grey enamel panel with a moulded black bezel, knurled knobs with aluminium caps, push buttons with small lamps, sockets with their cables, an amber pilot lamp. The knobs are set to what the screen shows. Use it for physics and electronics, sound and music, waves, rhythm and frequency, signals and measurement, the heart and the body's other rhythms, and for any subject that is about seeing something invisible measured.

Its neighbours: `ascii-crt` is the raster screen of a terminal, every picture a character on a grid with scanlines; here there is no raster and no character grid, a beam draws free vectors and the instrument around it is part of the picture. `neon-tubes` is glass tubes bent into signs in a dark room; here one thin beam draws on one screen. `hologram-hud` floats translucent interface panels in space; here the screen is a physical instrument with a scale, and every line is a measurement. `flow-field` draws particle trails as generative art; here every trace has a scale, a readout and a cause. Take `oscilloscope` when the film is about how something varies, adds up or comes apart.

This file is the look contract: palette, medium, line and light, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a working analogue oscilloscope. The screen is the dark green-black of unlit phosphor (`#040706`, lifted to `#0b120f` where the graticule's lamp reaches), the graticule's divisions are etched lines a little lighter than the glass, with ticks every 0.2 division on the centre lines and dashed lines a quarter in from top and bottom. Everything else on the screen is light from the beam: a sharp core about 2 px wide at 1080p in a soft halo, green `#39ff8a` where it is fresh, yellow-green `#b4ff2e` where it is fading, near white in the hottest beads. The same line is visibly brighter at its turning points and faint on its steep flanks. Words are written in the beam's own single-stroke letters. Readouts sit in the four corners of the graticule. The instrument fills the rest of the frame: the panel to the right in 16:9, below and above in 9:16 and 1:1, its knobs, lamps and buttons agreeing with the screen (the X-Y lamp lit for a figure, ADD lit for a sum). A frame fails if a word on the screen is set in a typeface, if a shape is filled, if a line has the same brightness all along, if the screen glows green all over, if there is a second hue on the screen, if the panel carries a maker's name, a model number or a logo, if the knobs contradict the readouts, or if anything flashes over most of the frame.

## Palette

The screen has one hue that ages; the instrument is cool and neutral; the only warm light is the pilot lamp. Tokens in `kit/theme.css` (the tube's own constants are `LOOK` in `kit/scope.js`):

| Token | Hex | Use |
| --- | --- | --- |
| `--ground` | `#06090a` | the room round the instrument; the film's background |
| `--phosphor` | `#39ff8a` | fresh light, under the beam |
| `--afterglow` | `#b4ff2e` | light fading (the phosphor's slow component) |
| `--hot` | `#f2fff4` | overdriven cores, beads where the beam rests |
| `--screen` | `#060b08` | the unlit phosphor |
| `--enamel` | `#2c3742` | the panel, lit from the upper left (`#3d4a57` to `#1b232b`) |
| `--bezel` | `#121518` | the moulded frame round the screen |
| `--legend` | `#e3e0d6` | printed legends on the panel |
| `--lamp` | `#ffb347` | the pilot lamp, the only warm colour |

Knob caps are brushed aluminium `#aeb4ba` to `#6c737a`, skirts black `#17191c`, button lamps green `#7dff9e`. The screen's light spills onto the bezel's inner bevel and the panel near it, in the phosphor's green, as strong as the screen is busy.

## The medium, and how the kit makes it

The tube (`kit/scope.js`) is a WebGL2 renderer of beam light. A scene hands it paths in graticule divisions; it cuts them into segments and lays each segment's light as the integral of a Gaussian spot along it, so a polyline has no beads at its joints and only the beam's speed decides how bright it is. Light has two parts: fresh (decays with τ 45 ms) and afterglow (τ 420 ms, 42 % of the fresh light), drawn in their two colours. The light is bloomed through six blur levels (weights: near 0.5, mid 0.1, far 0.025, so the screen never fogs), toned with 1 − e^(−1.3 x) and dithered. The composite then adds the unlit phosphor, the graticule computed in the glass's own plane (trace light scatters into the etched lines), a soft reflection fixed in the frame and a vignette.

The camera is a pinhole 10 divisions in front of the glass. The phosphor lies 0.14 division behind the glass and the panel 0.3 in front of it, the knob caps 0.14 to 0.2 nearer still, so when the camera drifts the graticule slides over the trace, the bezel over the screen and the caps over their scales. One division is W/19.6 px in 16:9 (98 px at 1080p), H/16.8 in 9:16 and H/11.15 in 1:1. The graticule is 12 × 8 divisions in 16:9, 8 × 10 in 9:16 and 10 × 8 in 1:1.

Persistence is a pure function of time. A scene never accumulates frames: each frame it redraws what the beam traced in the last few hundred milliseconds with falling intensity (a figure is copied every 12–35 ms of its past, `roll()` walks back along the spot's path, the outro's spiral draws its last 1.25 s). A line the beam keeps redrawing (a word, a held trace) is `steady`: full fresh light and a little afterglow. An exit stops the redrawing: what is left sinks into the afterglow and goes.

The panel (`kit/panel.js`) is Canvas2D over the tube, cut open at the screen and seen by the same camera. Enamel with a fine orange-peel mottle, the bezel's shadow and lip, VOLTS/DIV and TIME/DIV switches with 1-2-5 scales, small pots, the buttons CH 1, CH 2, ADD, X-Y with their lamps, RUN/STOP, input sockets with cables, the pilot lamp. Legends are our own plain engineering words in Jost; there is no maker, no model and no real instrument's layout.

## Line and light

- Brightness follows the beam's speed. A trace's density falls with its slope (`sweep()`: k / √(1 + slope²)), so verticals are faint threads; a figure is brightest at its turning points (`figure()`: up to 3.2 × where it slows); a stroke ends in beads (`line()`: 0.05 at each end, 0.035 at corners in proportion to the turn).
- Densities: written words 0.85–1.0, accent words 1.5–1.6, traces 0.9–1.0, readouts 0.5, cursors 0.4–0.55 and always dashed, helpers (zero lines, reconstructions) 0.15–0.3, far scenery 0.4–0.6.
- What was just written is hot for a moment (fresh light × 1 + 1.8 e^(−age/0.12 s)) and settles. While writing, the spot itself shows as a bright dot.
- No fills. An area is shown by its outline, a beam of light by a fan of faint lines, a lamp or a window by a dot where the beam rests.
- Two or three bright things at most per frame; everything else steps back in density.

## People, places and things

`kit/vector.js` draws them the way a vector display does: outlines and single lines, no fill, no shading. A person is a ring for the head, a line for the body, arms and legs bending at elbows and knees (`person()`, walking with `phase`). There are a lighthouse, a freighter, gulls, a house, trees, a town's roofline with lit windows, a suspension bridge, a car with turning wheels, hills and a rocky headland, the moon and stars, water in crests that catch a light, and things that turn in 3-D: a wireframe globe, an atom, a gear, any wireframe (`wire()`, `box()`) with its far edges dimmer. Far things are dimmer than near ones, and layers slide at their own speeds as the view drifts (pan × (1 − depth)). A vector display has no hidden lines of its own: a scene removes them, breaking a far line where a nearer shape stands (the place block breaks the horizon behind the ship and stops the far crests at the headland).

Signals carry the rest: `wave.sine`, `square`, `triangle`, `saw`, `pulse` (band-limited, with their ringing) and `beat` (a heartbeat). A topic is shown as its measurement wherever it can be: a sound as its wave, a rhythm as a pulse train, growth as a trace with a scale, a comparison as two channels.

## Type

- On the screen there is only the beam's own single-stroke font (`kit/vfont.js`, drawn for this preset): monoline, cap height 1 em, x-height 0.7 em, descenders 0.28 em, tracking 0.07 em, word space 0.36 em, leading 1.45–1.62. Figures are tabular (0.7 em). German letters are composed from base and mark (ä, ö, ü, ß and the rest of Latin, Greek and the usual signs).
- Accent: `*word*` is slanted (0.2, about 11°) and 1.5–1.6 times brighter. Never a second colour, never underlines.
- Cap heights in divisions: titles 0.72–0.8 in 16:9 and 0.58–0.64 in 9:16 and 1:1; a statement 0.8; a number's figures 1.5–2.0; headings and captions 0.5–0.6; labels 0.22–0.3; kickers 0.25–0.3 in capitals tracked 0.16 em.
- Readouts sit in the corners, 0.26 division in, 0.2 division capitals tracked 0.12 em, in the instrument's language with units in their own case: `CH1 500 mV   2 ms`, `X–Y`, `AUTO`, `TRIG’D`, `ADD`, `MAX 72 GW`. Their values come from what is drawn (the trace's scale, the figure's ratio, the live phase).
- The beam writes 20–30 letters a second and never takes longer than 1–2 s for a text, the kicker first.
- On the panel: Jost 700 capitals for section heads, 500 for legends, tracked, printed in `--legend`. Jost comes from the tool's own font library.
- Studio edits the words through transparent HTML stand-ins (`.proxy`) laid over what the beam wrote; what is seen is always the beam.

## Motion

- The beam draws everything in: texts letter by letter, a trace on its first sweep (0.5 s), vector art stroke by stroke (0.25–1.1 s a motif), a chart stem by stem.
- The instrument acts: the trigger catches and a restless band of traces collapses into one (statement), the range switch clicks as a number grows (number), ADD lights and the waves slide into their sum (signature), X-Y figures turn as their phase drifts (title), the power goes off at the end (outro).
- The camera drifts 0.02–0.06 division a second sideways and creeps 0.4–0.6 % a second closer; the glass and the bezel slide against the trace.
- Exits: the beam stops redrawing, words sink into the afterglow (0.45 s), figures collapse to a line or a dot (0.6 s).
- Flashing: the brightest thing is a dot (a lamp flaring, the resting spot), never the frame, never more than once a second; the lighthouse flares twice a turn of 10 s.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | X-Y mode: a Lissajous figure of the given ratio turns beside the title the beam writes; live phase readout | `kicker`, `title`, `ratio`, `out` |
| `blocks/statement.html` | One sentence written large; under it a free-running trace that the trigger catches when the sentence stands | `kicker`, `text`, `lockAt`, `out` |
| `blocks/number.html` | Big beam figures count up; beside them a sine measures the number, the range switch autoranging, cursors on zero and crest | `kicker`, `value`, `decimals`, `unit`, `caption`, `out` |
| `blocks/steps.html` | A staircase trace climbs a tread per beat with each step's words on its tread (a numbered list above it in 9:16 and 1:1) | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/chart.html` | Values as sampled stems with beads, the graticule as the grid (the readout says what a division is worth), a faint reconstruction, a cursor on the largest | `kicker`, `caption`, `values`, `labels`, `unit`, `decimals`, `out` |
| `blocks/place.html` | A headland at night in vector lines: stars, moon, island, lighthouse turning its beam, a freighter, gulls, a keeper walking, the sea in moonlit crests, layers in parallax | `kicker`, `caption`, `note`, `out` |
| `blocks/sum.html` | The signature: harmonics in rows slide one by one into their sum until a square wave stands; optionally they come apart again | `kicker`, `caption`, `waves`, `sumAt`, `splitAt`, `out` |
| `blocks/outro.html` | Closing words beside a spot that spirals in to rest; on the exit the instrument is switched off | `kicker`, `title`, `note`, `settle`, `out` |

Every block lays itself out for 16:9, 9:16 and 1:1, returns actors for its words and its hero (the trace, the figure, the lighthouse), and leaves through `out`.

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/scope.js` | `scope()` the tube: `begin`, `path`, `line`, `dot`, `toPx`, `scale`, `energy`, `end`; `instrument()` the per-format geometry; `aged()`, `steady()` the phosphor's two lights; `LOOK` |
| `kit/panel.js` | `panel()` the instrument round the tube: `draw({ set, power, spill, time })` with knob positions, button lamps and the screen's spill; `VDIV`, `TDIV` scales |
| `kit/vfont.js` | the beam's lettering: `setText()` fits a text to a width in lines, `written()` the strokes so far |
| `kit/signals.js` | `wave`, `sweep()`, `roll()`, `figure()`, `write()`, `letters()`, `strokes()`, `hold()`, `glow()`, `dashed()`, `parseWaves()`, `parseValues()`, `niceStep()` |
| `kit/vector.js` | motifs as strokes: `person`, `lighthouse`, `ship`, `gull`, `house`, `tree`, `skyline`, `bridge`, `car`, `ridge`, `cliff`, `sea`, `moon`, `stars`, `globe`, `atom`, `gear`, `wire`, `box`, `arrow`, and `move`, `dim`, `join` |
| `kit/screen.js` | `stage()` tube and panel per size, `pick()` a format's layout, `drift()` the camera, `readouts()`, `proxy()`, `actorOf()`, `exitOf()`, `ratioOf()` |
| `kit/kit.js` | shared helpers and `fontsReady` |
| `kit/theme.css` | tokens, the two canvases, the proxies |

A new scene: `const { S, P } = stage(cache, tube, panel, W, H)`, `S.begin(time, drift(S, time))`, draw with `signals.js` and `vector.js` in divisions, `readouts()`, `S.end(time)`, `P.draw({ set: {...}, spill: S.energy(), time })`, then proxies and actors.

## Don't

- Don't put anything on the screen that the beam did not draw: no images, no fills, no gradients, no HTML text you can see.
- Don't add a second hue to the screen; warmth comes only from the pilot lamp.
- Don't let the panel lie: switches, lamps and readouts show the screen's real settings.
- Don't name a maker or a model, draw a logo or copy a real instrument's front panel.
- Don't make afterglow by keeping old frames: compute it from time.
- Don't write more than four lines on the screen at once, or more than one sentence large.
- Don't run the beam along a graticule axis for long: it vanishes into the scale.
- Don't strobe, and don't brighten the whole screen.

## Pitfalls

- JavaScript's `\s` matches U+2007 and the no-break space. The lettering splits words on ASCII spaces only, so readouts can hold their gaps with figure spaces.
- Copies of a turning figure drawn 50 ms apart read as separate parallel lines. A real beam retraces the figure about a hundred times a second: copy it every 12 ms and share the light between the copies.
- High bloom weights spread a green fog over the whole screen. Keep the far blur levels very low.
- A vector display shows lines behind lines. Remove hidden lines in the scene.
- 1-2-5 scales leave a trace at 40 % of the room when a value is just over a step. The chart uses 1-2-2.5-5; the number block accepts what autoranging does, as an instrument would.
- Upper-casing a readout turns `ms` into `MS`. Write readouts in capitals and keep the units' case.
- Knob caps nearer the lens slide over their own scale numbers at the panel's far end; keep their height at 0.2 division.
- `S.scale()` without an argument means the phosphor's plane; an undefined plane gives NaN actor boxes.

## Lineage

Inspired by the Oscilloscope Math style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
