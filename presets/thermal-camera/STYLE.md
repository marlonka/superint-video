# thermal-camera: art direction

The view through a radiometric thermal camera. Nothing in the picture has its own colour: every surface is shown by its temperature, mapped through a false-colour palette between a level and a span, so warm things glow and cold things sink into the dark. The picture is soft and a little grainy, the way a microbolometer sees: a coarse grid of readings, a lens that blurs, a faint stripe pattern from the detector. Heat behaves as heat does: it creeps through walls and arrives blurred, leaks at window frames, eaves and slabs, rises off a mug as a thin warm plume, sits in a deer's eyes and breath while its coat stays cold, and the clear night sky is the coldest thing in the frame. Over the picture lies the camera's own interface: a scale bar, spot meters, measuring boxes, a hot-spot marker, an isotherm that paints everything above a threshold green, and a scan line that turns the eye's picture into heat. Every number on screen is read from the same field the colours come from. For energy and buildings, heating and insulation, wildlife at night, electrics and machines, the body and anything where the invisible warmth is the story.

Beside its neighbours: `neon-tubes` is light that things give off, coloured by their gas, falling on a wall; here nothing gives off light at all, colour is a measurement, and the frame is an instrument's display. `flow-field` draws abstract fields of streaming particles; here the field is attached to things (a house, a radiator, an animal), is shown through a palette and a sensor, and is read with meters. The `security-xray` preset of this family sorts matter into material classes by how it absorbs; this one knows only temperature.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame recorded by a thermal camera: one palette across the whole picture, brighter always meaning warmer, a scale bar whose ends match what is on screen, a picture that is soft at the sensor's resolution with fine grain, and a temperature for every surface that follows from how heat moves (heated things leak at their weak points, glass and bare metal mirror their cold surroundings, a coat insulates, gases are thin). Readings agree with colours: a spot that shows 31 °C sits on a colour that the scale bar puts at 31 °C. A frame fails if anything has a colour of its own inside the picture (a red car that stays red, a blue sky), if an edge is crisper than the sensor could resolve, if heat stops at a hard edge where it would have spread, if a plume or breath is a solid shape, if a number is made up rather than read, or if the interface uses a typeface, colour or layout that belongs to a real camera maker.

## Palette

The picture's colours are the palettes in `PALETTES` in `kit/thermal.js`, cold to hot; `paletteCss()` and `paletteStops()` give them to HTML and SVG. Every block takes a `palette` prop.

| Palette | Stops | Use it for |
| --- | --- | --- |
| `iron` | near black `#02010a`, indigo `#46108f`, magenta `#b92468`, orange `#f88914`, yellow `#fdbf2b`, white `#fffcf0` | The default: buildings, rooms, animals; the most readable gradient. |
| `whitehot` | `#060607` to `#f7f7f2` | Inspection: an isotherm's green stands out best on grey. |
| `blackhot` | the reverse of white-hot | Night search: warm bodies in black on a light ground. |
| `rainbow` | indigo, blue, cyan, green, yellow, red, near white | Small differences: a narrow span on a wall, a floor, a board. |
| `arctic` | blues for the cold half, amber to cream for the warm | Stories about cold: frost, draughts, a cold bridge. |

The page tokens in `kit/theme.css` are for the interface and the words:

| Token | Value | Role |
| --- | --- | --- |
| `--night` | `#04020c` | The coldest end of iron; the film's `background`. |
| `--ink` | `#ffffff` | Every reading, label and word over the picture, always with a dark halo. |
| `--ink-dim` | 72 % white | Details, sources, steps already passed. |
| `--panel` | `rgb(5 3 14 / 64%)` | Behind chips, the readout list and box labels. |
| `--hot` | `#ffc531` | The marked word in words over the picture: it reads as hot. |
| `--max` | `#ff4a36` | The hot-spot marker. |
| `--cold` | `#4cc9ff` | The cold-spot marker. |
| `--iso` | `#3dff72` | The isotherm and anything that belongs to it. |

## The medium, and how the kit makes it

A scene paints its world once per frame through one painter `D` (`kit/thermal.js`), and every call writes two pictures: the temperature of each surface in °C into a half-float field at half the frame's size, and, when the frame needs it, the same world as the eye sees it at night into a colour canvas.

- Surfaces: `D.fill(path, T, look)` and `D.stroke(...)` with T in °C or a heat gradient (`D.lin`, `D.rad`), and the eye's colour or gradient (`D.vlin`, `D.vrad`).
- Heat that has passed through a solid: `D.bleed(draw, blur, within)` paints sources (a radiator behind plaster, a pipe under screed, a leaking frame) into a quarter-size layer, blurs it by the conduction distance and adds it to the field.
- Gases: `D.haze` and the plume and breath motifs blend toward a temperature with an alpha, so a plume is warm air mixing with cold, not a shape.
- Extra heat: `D.add` (inside a path) and `D.glow` (a soft spot, an eye, a hot terminal).

`C.end(time, view)` then runs one WebGL2 pass that does what the camera does. The lens integrates the field into a sensor of 270 readings on the short side; the detector adds grain (two hashes per reading, a new pattern twelve times a second), faint column stripes and row flicker, and corners that read a little cold. The display brings the readings back up with a Catmull-Rom filter, lifts fine detail a little, and maps them through the palette between `lo` and `hi`. Above `iso` the isotherm paints the picture green. A scan line (`scan`) or a fixed divider (`split`) shows the eye's picture on one side of it: a low-light camera's view, soft, grainy and desaturated, its lights blooming. `fade` takes the frame to black.

Readings come from the field: `C.read(x, y, r)` for a spot, `C.stats(x, y, w, h)` for a box's minimum, maximum, mean and where they are. The interface (`kit/hud.js`) draws them in SVG and HTML over the canvas, crisp at any size.

## Shapes, heat and light

- Heat follows the physics, not the drawing. A heated house leaks along the top of each window frame, at the meeting rail, under the door, at the floor slab, the eaves and the ridge; its radiators show through the wall below the windows, blurred. Insulated, the same house reads almost at the air's temperature.
- Glass and bare metal mirror: a window at night shows the cold sky, a steel cabinet the room. Never paint glass by the temperature behind it.
- The clear night sky is colder than anything on the ground (−30 °C and below), warmer toward the horizon; snow radiates to it and reads colder than the air.
- Animals and people: the coat or clothing insulates and stays near the air, coolest where it faces the sky; eyes, the inside of the ears, the muzzle and bare skin are the hottest points; breath is a short warm puff in rhythm; legs cool toward the hooves and feet.
- Gases are thin: steam and exhaust are faint and fade within a few of their own widths; a chimney plume is hot only at the outlet and bends with the wind.
- Edges are as soft as the sensor makes them. Hard lines exist only where materials meet (a frame against glass); heat never ends at a hard edge.
- Light in the eye's picture is low: lit windows, a door lamp, a few stars. The eye sees little at night; that is why the camera is there.

## People, places and things

The world is ordinary and close: a house at the edge of a forest on a winter night with a car that has just arrived and its driver walking to the door, two roe deer at the field's edge and a fox crossing the snow; inside, a plastered wall with studs and a pipe behind it, a radiator under a window, a heating loop under a floor, a mug of something hot on a table, an electrical board with one loose terminal. The motifs in `kit/motifs.js` paint each of these as temperatures and as a night photograph at once. New motifs start from a physical question: where is it heated, what insulates it, what does it mirror, how does its heat leave.

## Type

Two faces that come with the tool: Geist for words, JetBrains Mono for the camera's readings and labels.

- Readings: JetBrains Mono 700, white with a dark halo, one decimal, the language's decimal mark and a real minus (`num()`, `degC()`), `°C` after a thin space. They flicker in the last digit four times a second, as a meter does.
- Words written in heat (the title, the outro's closing line): Geist 800 painted into the field with `heatWords()`, a crisp core and a glow that has crept into the surface, the marked word hottest; an invisible copy (`ghost()`) lies over them so Studio can find and retype them. Use them only on a surface that could hold warmth, and only for a few words.
- Words over the picture (statements, labels, captions, names of places): Geist 650 to 700 in white with a soft dark halo (`.say`), the marked word in `--hot`; details in `.sub`; small labels in chips (`.chip`) on the panel colour.
- Sizes are in vmin: titles 11 to 14, statements 6 to 7.5, figures 21 to 30, captions 4.6 to 6, steps and labels 3.6 to 4.6, readings 1.6 to 2.7.

## Motion

- The scan: a scene can open on the eye's dark picture and cross it with a scan line (a steady sweep with a slight tilt, about a second for the frame); the heat is there behind it. The outro sends it back.
- The camera settles: it may open on a wide, dim span and find its level within the first second.
- Heat moves slowly and for a reason: water fills a radiator from the top, a front advances along a loop and cools as it goes, a drink cools a little, a hand print fades as the wall takes its heat, plumes and breath rise. Nothing else moves except animals, people, the car's exhaust and a slow pan.
- The interface comes after the picture: status line and time stamp first, then the scale bar, then meters and boxes, each collapsing onto its point. Words come in the way a display updates, in a few steps.
- Grain changes twelve times a second, readings four times a second.
- Leaving (`out`): words written in heat cool and spread into the surface; other blocks fade with their interface; the outro scans back to a plain wall.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title as heat left on a plain wall: a scan line turns the eye's wall into heat and the letters are there, the marked word hottest, a hand print beside them, studs and a pipe behind the plaster; Sp1 finds the marked word, a box measures the hand | `kicker`, `title`, `palette`, `out` |
| `blocks/statement.html` | One sentence beside a hot drink on a table: the camera settles, steam rises, a spot meter reads the drink as it cools | `kicker`, `text`, `source`, `palette`, `out` |
| `blocks/number.html` | A figure that the picture earns: a cold radiator under a window fills with hot water from the top while the number counts up; a spot on the inlet and a box over the panel | `value`, `decimals`, `unit`, `kicker`, `label`, `note`, `count`, `palette`, `out` |
| `blocks/steps.html` | Two to four steps along a heating loop seen from above: the hot water reaches each numbered station in turn, its meter reads the floor there, and the list moves on with it | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `palette`, `out` |
| `blocks/compare.html` | Two cases under the same level and span: an old house and the same house insulated, a box over each wall and the difference of their means between them (stacked in 9:16) | `kicker`, `caption`, `left`, `right`, `palette`, `out` |
| `blocks/place.html` | A place at night: the eye's dark picture, a scan into heat, a farmstead with a car just arrived, its driver, two deer and a fox, a slow pan, the name in the night sky | `kicker`, `name`, `detail`, `palette`, `scan`, `out` |
| `blocks/isotherm.html` | Signature: an isotherm finds the fault. Its threshold sweeps down over an electrical board until only one loose terminal is left green; the hot-spot marker, a box and a named leader settle on it | `kicker`, `caption`, `detail`, `tag`, `threshold`, `sweep`, `palette`, `out` |
| `blocks/outro.html` | The last words written in heat on a wall, traced in from the left, the next episode in a chip; at `out` the scan crosses back and the eye sees a plain wall | `kicker`, `line`, `sign`, `palette`, `out` |

`*word*` marks the hottest word (in heat) or the `--hot` word (over the picture). Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from what a person with a thermal camera would point it at for that moment, and at what level and span.

## Kit

| File | What it holds |
| --- | --- |
| `kit/thermal.js` | The camera: `camera()` (with `C.begin`, `C.end`, `C.read`, `C.stats`, `C.box`), the painter `D` (`fill`, `stroke`, `haze`, `add`, `glow`, `light`, `lin`, `rad`, `vlin`, `vrad`, `bleed`, `text`, `heat`, `look`), `PALETTES`, `paletteAt`, `paletteCss`, `paletteStops`; time `clamp`, `prog`, `ease`, `step`, `flicker`; type `fmtT`, `measure`, `ink`, `runs`, `plain`, `wrap`, `wrapEven`, `markup`, `font`, `setLines`, `heatWords`, `ghost` |
| `kit/hud.js` | The interface: `hud()` with `scale`, `status`, `readout`, `stamp`, `spot`, `box`, `marker`, `tag`, `iso`, `centre`, `chip`, `say`; `num`, `degC`, `clock` |
| `kit/motifs.js` | The world as temperatures: weather `NIGHT`, `ROOM`; paths `smooth`, `poly`, `rect`, `rrect`, `ellipse`, `tube`, `limb`; outside `sky`, `snowfield`, `treeline`, `tree`, `conifer`, `plume`, `breath`, `house`, `shed`, `car`, `deer`, `fox`, `person`; inside `wall`, `handprint`, `mug`, `radiator`, `floorLoop`, `cabinet`, `windowIn`, `table` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `count`, `splitWords` and more |
| `kit/theme.css` | The page tokens, the canvas `.cam`, the interface layer `.hud` and the words `.words`, `.say`, `.sub`, `.big`, `.chip`, `.ghost` |

A new scene: in `once()`, `const C = camera(canvas, {width, height, range, seed})` with a `range` that holds every temperature in the scene, `const I = hud(svg, words, C)`, and a layout per format from `C.F` (x as a share of the width, y of the height, sizes in vmin through `C.u`). Every frame: `const D = C.begin({eye, ground})` (eye only while a scan or split shows it), the world through the motifs, `C.end(time, {lo, hi, palette, …})`, then `I.begin()`, the interface with readings from `C.read`/`C.stats`, `I.end()`, the words, and `{ actors: [...] }` through `C.box()`. Give every scene its own seeds.

## Don't

- No camera maker's name, logo, interface layout or typeface, no menu or icon copied from a real device, no overlay from a film or a game.
- No made-up readings: every number on screen comes from `C.read` or `C.stats`, and the scale bar shows the `lo` and `hi` the frame uses.
- No colour of its own inside the picture, no glowing HTML, no gradient standing in for heat.
- No two palettes in one frame, and no change of level or span between two scenes that are compared.
- No solid plumes, no hard edges on heat that has spread, no warm glass.
- No people as targets: no crosshairs on faces, no tracking of a person as a threat; measure buildings, machines and animals.
- No long text written in heat: a sentence goes over the picture in `.say`.

## Pitfalls

- GLSL ES 3.0 keeps `flat` as a keyword, and a uniform named `step` hid the built-in function: the shader did not compile until they were renamed (`flatK`, `stp`).
- Words written only into the quarter-size bleed layer came out blurred beyond reading: `heatWords()` adds a crisp core in the field itself and keeps the blur for the glow around it.
- The first plumes were chains of beads, then solid candle flames: puffs now travel up a continuous column, mix with the air fast, stay thin and bend with the wind, and the span decides how much of them saturates.
- Animal legs ended in round blobs: `ellipse()` clamped its radii at 0.1, which is huge inside a motif scaled to unit size. It clamps at 0.0001 now; legs are `tube()`s with straight sides and round caps.
- `D.bleed()` ignored the painter's transform, so heat behind a scaled or moved motif landed somewhere else: the bleed layer takes the field's current transform.
- Bare hands glowed white-hot at the ends of every arm: people wear gloves by default.
- Every window frame leaked the same and the house looked drawn: each window has its own share of the leak, and one sash is tilted open.
- In the compare block the second view's sky and snow were painted over the first house: shared land is painted once, or once per clipped strip in 9:16.
- The outro's scan back started on the wrong side and showed the eye's picture at once: `side` says which side of the line keeps the heat.
- A full stop after a marked word stood one space away ("leuchtet ."): `wrap()` glues punctuation that touches a marked word.
- A trace reveal clipped only the glow of words written in heat, so the crisp letters showed at once: `heatWords()` clips both with `within`.
- Window glass painted at the outside air's temperature turned every window into a black hole: the inner pane of double glazing sits between room and outside and mirrors the room a little.
- Readout names longer than a few letters ran into their values: the value column is measured from the longest name.

## Lineage

Inspired by the Thermal Camera style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
