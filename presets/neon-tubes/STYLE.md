# neon-tubes: art direction

A street at night, told by its signs. Every word and every picture is a tube of bent glass on a wall: a column of glowing gas in its colour with a hot, nearly white core, electrodes painted black at its ends, clips that hold it to the bricks, a shadow behind it. The light is the point: the tubes light the wall in their own colours and catch on every brick edge, their halo hangs in the wet air, rain shows only where it falls through the glow, and the wet street below mirrors the signs in rippled streaks. Lettering comes on letter by letter with the stutter of a gas striking, one tired letter keeps flickering, pictograms move the way sign makers animate them (several tubes switched in a fixed rhythm), numbers count on price-board digits of seven straight tubes, and at the end the lights go out one by one. For city stories, shops, food and nightlife, music, the late hours, and any explainer that wants warmth in the dark.

This glow is physical: the light comes from objects in a place, it falls on a real wall and a wet street, and every sign has the parts a sign maker would fit.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Show where the light goes

Pair a tube with a second image of its shape on the road. `frame(N, x, y, w, h, { gas: 'cyan', chase: time })` sends a pulse along two rows of short tubes beside a powered frame. Leave four tube widths above and below it. Draw `shopwindow`, `street` and a passing `walker` in that order. Pass the pavement’s top edge as `street` in `N.end` for the reflection. The lit umbrella rim and dark cloth should still read as separate shapes at half size.

## The frame test

Pause any frame. It must pass for a photograph of real signs on a real wall at night: every line of light is a tube of even width with rounded ends or black electrodes, every word is bent from the tube face, the wall shows brick, plaster or a board under the light, and the colour of each sign falls on what is around it. Lit tubes have a white-hot core and a saturated edge; unlit tubes show as glass. A frame fails if anything glows without a tube to give the light (a glowing HTML word, a gradient used as a halo, a flat light box), if a lit area burns out into a flat block, if text is set in a normal font over the picture, if a tube changes width or has a sharp corner, if the wall is a flat colour, or if the light ignores the wall (a sign that does not tint the bricks next to it).

## Palette

The night is near black with a cold ambient; colour comes only from the gases. The gases live in `GAS` in `kit/neon.js`, each as the lit column (`tube`), its hottest middle (`core`) and the unlit glass; the page tokens in `kit/theme.css` repeat them for HTML.

| Token | Value | Role |
| --- | --- | --- |
| `--night` | `#07060c` | The ground before the light pass; the film's `background`. |
| `--brick` | `#4a2a24` | The walls in daylight; the light pass makes them night. |
| `--pink` | `#ff3d9e` | The main gas: titles, closing lines, marked words, the bar that matters. |
| `--cyan` | `#2ef2ff` | The second gas: frames, rings, kickers, marked words in pink lines, other bars. |
| `--gold` | `#ffc93c` | Figures, names of places, pictograms of food and ideas. |
| `--white` | `#fff1dc` | Running text: statements, labels, details. Burns at 0.62 of the others' power. |
| `--red` | `#ff3a24` | Clear red neon: hearts, warnings. |
| `--orange`, `--green`, `--blue`, `--violet` | | Further gases for a second sign in a frame; never more than three gases in one frame. |

Surfaces are painted as they would look by day and lit by the pass: brick (`#5a3128` and neighbours), painted brick (`#3a3a42`), plaster, glazed tiles, sign boards in near-black (`#16141b`), enamel plates in dark blue with a cream line, metal greys for pipes, raceways and transformers. Room light in windows is warm (`#ffb46a`) or cold (`#9fd8ff`) and always low.

## The medium, and how the kit makes it

A scene draws into four canvases at the output size and calls one WebGL2 pass (`N.end()`), which makes the night:

- `base`: the surfaces in daylight colours (walls, boards, the glass of the tubes, people, the street).
- `light`: what gives light, in linear light (the gas columns, low room light, lamps).
- `relief`: the height of the wall in red (bricks stand out of the mortar, boards and plates out of the wall) and how much the ground mirrors in blue.
- `rain`: the streaks of rain and the rings of drops on the ground.

The pass blurs the light into a pyramid of six levels. The wide levels light the surfaces in the colour of the signs and catch on the relief facing them; the narrow levels make the halo round each tube; a little of the widest level hangs in the air. Below the street line the ground mirrors everything above it, drawn out and broken by ripples. Rain is lit by the light around it. A tone curve lets cores burn to white while edges keep their gas colour; grain steps twelve times a second, with a soft vignette.

A tube (`tube()`) is three strokes of light (the column, a brighter middle, the core) on a glass body with a dark rim, a shadow on the wall, black electrodes with a metal cap at both ends, clips that interrupt the light, and painted-out stretches where it runs behind. Lettering (`neonText()`) is the same, built from the masks of Tilt Neon's glyphs eroded inward. Power runs from 0 (glass) to 1 per tube or per letter, so `ignite()`, `buzz()` and `douse()` make every switch-on, flicker and switch-off.

## Shapes, line and light

- One tube width per sign: about 9 % of the letter height for lettering, a tenth of the ring for rings, 0.85 vmin for dashes and frames of small signs. Bends are round; corners are arcs.
- Every tube that ends has electrodes; closed loops (frames, rings) have their two ends meeting at a gap with electrodes, or run round without ends where a frame hides the joint.
- Signs sit on something: a raceway under a line of letters, a black board with screws behind a pictogram or a chart, the bricks themselves with clips. A transformer box and its cable, a drainpipe, a window frame give the wall its scale.
- Light is low except in the tubes. Windows, fanlights and shop windows give a few per cent of a tube's light, with their glazing bars, shelves and goods cut out of it, so they read as rooms and not as light boxes.
- Unlit tubes are visible: milky for coated gases, tinted for clear ones, darker still for the unused strokes of digits and meters so that the lit ones read.

## People, places and things

The place is a city street at night: brick fronts with windows lit or dark, shopfronts with shutters or lit windows full of shelves, doors with fanlights, drainpipes, enamel plates, a kerb and a road that are always wet. People are dark figures passing under umbrellas in muted reds and blues, lit only by the signs; they never stop or look at the camera. Things are what a sign maker bends: a cup that steams, a heart that beats, a bulb with rays, a star that twinkles, an arrow whose chevrons chase (`PICTO` in `kit/signs.js`). New pictograms are a few tubes drawn in a unit box, each with a gas role and the frames it is lit in.

## Type

Tilt Neon (SIL Open Font License, in `kit/fonts/`) for every word bent in tube: its strokes have the even width and round ends of glass tubing, and `neonText()` turns each glyph into a lit tube with its own power. Its capital B leaves its foot open and reads as ß in German; the kit closes it with a short tube. Figures on boards are `digits()` (seven straight tubes each, slanted a little) rather than glyphs. Painted words (a source on an enamel plate, labels on a board) use the same face through `paint()`, lit only by what falls on them. Sizes are in vmin: titles 9 to 16, statements 6.5 to 9, running labels 3.5 to 5, painted sources 2.3 to 3. A line has at most about 30 characters at title size; longer words go into a statement frame.

## Motion

- Switching on: a sign comes on in the order a sign maker would wire it: frame or ring first, then the words letter by letter (40 to 70 ms apart), the marked word last. Each tube stutters into light over 0.2 to 0.6 s on a 24 per second step (`ignite()`), dim at first.
- Living: one tired tube per scene at most (`buzz()`): steady for seconds, then a short stutter. Animated pictograms step two to four times a second (`frameOf()`); dashes chase at nine steps a second.
- Counting: figures step twelve times a second; a stroke that has just come on burns low for one step.
- Switching off (`out`): signs go out in a few frames with one last flicker, one tube or letter after another (`douse()`); in the outro the last letter fights before it goes, then the windows go dark.
- Around the signs: rain falls all the time, drops ring on the ground, people walk past, the camera drifts slowly along a street. Nothing on the wall moves except light.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title as the big sign of a building in the rain: a framed kicker, the title in pink with a cyan word on raceways, one tired letter, a chasing arrow over a door, someone passing, the street mirroring it | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence in white tubes inside a cyan frame on a painted brick wall, the marked word in pink, the kicker over it, the source on an enamel plate | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | A figure on a price board: tube digits that count up with the unlit strokes showing, the unit beside or under them, what it means in white tubes, the source on a plate | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Two to four steps as round signs: a ring with its number per stop, the words beside it, dashed tubes that chase from stop to stop until the next one lights | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Values as a level meter on a board: columns of short tubes lit from the bottom, the marked bar in pink with a tired top tube, values over the columns, labels painted under them, the unit on a plate | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A street of shops at night with the camera drifting along it: lit windows upstairs, a sign over each shop, the name in big gold letters across the house, the detail in white, people under umbrellas | `kicker`, `name`, `detail`, `out` |
| `blocks/sign.html` | Signature: a pictogram that moves (cup, heart, bulb, star or arrow) on its board, with the words beside it in pink and white and the transformer under it | `icon`, `kicker`, `caption`, `detail`, `out` |
| `blocks/outro.html` | Closing time: the closing line in big tubes, the sign-off in a framed board with a beating heart; at `out` the lights go out one by one and the windows after them | `kicker`, `line`, `sign`, `out` |

`values` and `labels` are lists separated by commas; `highlight` is the number of the bar to mark (1 for the first, 0 for the largest). `*word*` marks a word for the second gas. Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from the sign a street would really have for that moment (a menu board, a hotel name, a pharmacy cross, a cinema's letters) and where it hangs.

## Kit

| File | What it holds |
| --- | --- |
| `kit/neon.js` | The night and the tubes: `night` (layers, `begin`, `end`, `box`), `GAS`, `linear`, `mixHex`; time `clamp`, `prog`, `ease`, `step`, `ignite`, `douse`, `buzz`; paths `seg`, `arc`, `bez`, `join`, `rrect`, `place`, `measurePath`; `tube`, `frame`, `raceway`, `glow`, `lamp`; lettering `FACE`, `measure`, `runs`, `plain`, `wrap`, `wrapEven`, `neonText`, `paint`; Studio `proxy` |
| `kit/street.js` | What the signs hang on: `bricks`, `plaster`, `tiles`, `noise`, `street`, `rainfall`, `splashes`, `board`, `plate`, `transformer`, `pipe`, `window`, `shopwindow`, `shutter`, `door`, `walker` |
| `kit/signs.js` | Pictograms and figures: `PICTO`, `picto`, `frameOf`, `digits`, `measureDigits`, `strokeLit` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `count` and more |
| `kit/theme.css` | Tilt Neon, the page tokens, the canvas `.night` and the transparent words `.words` |

A new scene: in `once()`, `const N = night(canvas, {width, height, seed})` and a layout per format from `N.F` (x as a share of the width, y of the height, sizes in vmin through `N.u`). Every frame: `N.begin()`, the wall, the fittings, the signs (each with its power from `ignite`/`douse`), the street, people and rain, then `N.end(time, {street: foot})` (leave `street` out when there is no ground in the frame). Lay every text prop's element over its letters with `proxy()` and return the main signs as `{ actors: [...] }` through `N.box()`. Give every scene and every tube its own seeds.

## Beside its neighbours

`pointillism` breaks light into separate points of pure colour that mix in the eye. `neon-tubes` is light in a place: thick glass tubes in several gases on a wall in a street, lighting bricks, rain and a wet road. Take it when the story belongs to a city at night, a shop, a bar, a stage, or wants warmth and nostalgia.

## Don't

- No real shop, brand, logo or slogan on a sign, no known sign of a real place, no lettering copied from a real sign.
- No glow without a tube: no CSS glow, no text-shadow, no blurred gradient standing in for light.
- No flat light boxes: lit areas stay low, with their structure cut out of the light.
- No more than three gases in one frame, and no more than one tired tube.
- No sharp corners or changing widths in a tube, no tube without electrodes or a frame that hides its ends.
- No long text in big letters: a sentence goes in a statement frame at most five lines long.
- No faces turned to the camera, no people lit by anything but the signs and windows.

## Pitfalls

- GLSL ES 3.0 keeps `flat` as a keyword: a variable of that name stopped the shader from compiling.
- The first light pass was nearly black and its rain looked like television static: the ambient was too low, and rain lit by its own brightness. Rain is now lit by the wide light levels, so it shows only near the signs.
- Lit windows and fanlights burned out into flat yellow blocks: the bloom levels and the light the area throws back on its own surface add up to several times its value. Area lights stay at one to four per cent of a tube's power, with dark albedo, and their bars and shelves are cut out of the light.
- White lettering bloomed into a smudge at statement size: the white gas burns at 0.62 of the power of the others.
- A layout written with x in vmin put the drainpipe in the middle of a wide frame: x is a share of the width, y of the height.
- Tilt Neon's capital B reads as ß in German words; the kit closes its foot with a short tube.
- Statements wrapped with one word alone on the last line: `wrapEven()` evens the lines out.
- A number laid out as it counted moved the board as digits were added: `digits()` lays out the final figure and lights the count right-aligned in its cells.
- Unlit strokes of digits and meters, in the same glass as a sign, made 5 read as 8: they are drawn in darker glass.

## Lineage

Inspired by the Neon Tubes style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
