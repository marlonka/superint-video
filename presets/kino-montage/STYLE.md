# kino-montage: art direction

A poster sheet of the late 1920s, filmed on a rostrum camera and cut like a montage film. Photographs of workers and machines, cut out with scissors and pasted on warm poster paper, stand against a red disc, black beams and red rays laid on the diagonal; footage of gears, driving wheels, cranes and smoking stacks runs inside windows cut into the sheet along the same axis. Heavy condensed capitals are printed in black, the word that matters reversed out of a red band. Everything arrives with a slam on the beat, the shots cut on the beat, and the sheet is printed in two inks only, black and one red, on paper that has gone a little yellow, then filmed on a print that weaves, flickers and carries grain and dust. For films about industry and work, the history of a company, a works, a trade or a city, milestones and anniversaries, infrastructure, and anything that is about many people building one thing together.

It is a photomontage. `bauhaus-shapes` builds its pictures from primary shapes in three colours and lets them click into place; there are no photographs and no faces. `vintage-collage` pastes nineteenth-century engravings on aged ledgers and maps with stamps and tape, and moves them like a paper-fastener puppet. `pop-art` is flat comic colour with Ben-Day dots and balloons; `silkscreen-poster` is a quiet travel poster in six flat inks. Here the pictures are photographs, the palette is black and one red on paper, the composition stands on the diagonal, and the time is cut: slams and hard cuts on a beat, never a gentle drift. Take `kino-montage` for work, industry and collective effort; `bauhaus-shapes` for how things are designed and made; `vintage-collage` for curiosities of the age of steam.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Cut on a shared shape

Start with a large silhouette whose strongest diagonal runs into the live picture. Hold the edges of `windowQuad` steady and swap the film inside on a mechanical beat. Match a `gears` hub to a pair of `wheels`, then cut from a connecting rod to the climbing cage on the left of the furnace in `works(g, w, h, time)`. Check the longest headline against the foreground cutout.

## The frame test

Pause any frame. It must pass for a frame of a film that shot a printed poster: warm paper with fibres and a fine tooth; solids of black and of one red, both a little mottled, the red printed over the photographs so they show through it; a strong diagonal (a beam, a ray, a stair, a parapet) that the picture is built on; at least one photograph, either a cut-out with a rim of white paper and a soft shadow or footage inside a window cut along the axis, in the ink's own greys with hard light and deep shadow; heavy condensed capitals, black on paper or paper on red or black. The film over it is alive: grain, a slight weave and flicker, halation round the bright paper, a vignette, a speck of dust. A frame fails if there is a third colour or a gradient fill, if a photograph is clean digital grey without grain and shadow, if a cut-out has no paper rim, if nothing in the frame is on a diagonal, if type is set in a serif or in lower case for a heading, if a red word sits on a red field, or if the smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#ebe2cf` | The poster paper, the reversed type, the rims of the cut-outs |
| `--ink` | `#17140f` | The black ink: beams, parapets, shutters, frames, type |
| `--red` | `#cf2a1d` | The one colour: the disc, the rays, the bands under accent words, the gauge |
| `--font` | Anton | Every heading, sentence, label and figure |
| `--label` | Jost | Kickers and the thanks in spaced capitals, details in sentence case |

Photographs are painted in the ink's own scale (`tone(v)`, 0 the ink to 1 the paper), never in neutral grey, so they belong to the sheet. Red is printed over what is under it (multiply): over paper it is red, over a photograph the photograph shows through. Where red has to stand on black (a sun on a black beam) it is printed opaque. Never put a red word on a red field.

## The medium, and how the kit makes it

- **The sheet.** `new Sheet(canvas, {width, height, seed})` in `kit/sheet.js` holds the frame. Per frame: `S.begin(time, ground)` lays the paper (`'paper'`, or `'ink'`/`'red'` for a solid sheet), the scene composes on `S.g`, and `S.print({...})` films it.
- **Ink.** `band(g, {x, y, len, thick, angle, from, to})` lays a beam along an angle (`to` growing is a beam shooting in), `disc(g, x, y, r, which, {sweep, ring, over})` a disc, a growing sector or a ring, `wedge(g, x0, y0, x1, y1, w, which)` a ray from a point, `inkFill(g, path, which)` any shape. Solids share one mottled tile per ink, with a few pinholes where the ink did not take.
- **Photographs.** `kit/photo.js` paints them. Footage, a pure function of time drawn into a box: `gears` (a cast spur wheel and its pinion turning, relit as it turns), `wheels` (a locomotive's driving wheels and coupling rod, steam at the cylinders), `lattice` (a steel tower or crane from below, cloud moving behind), `stacks` (chimneys from below, smoke on the wind), `works` (the whole works across the yard: blast furnace, stoves, chimneys, sheds, a gantry crane) and `sky`. `shot(g, quad, name, time, opts, {frame, zoom})` shows footage through a window cut in the sheet, `porthole(...)` through a round one; `slantQuad(cx, cy, w, h, angle, shear)` gives a window on the axis. `girder(g, x, y, w, h)` paints a riveted girder standing on end, for bars.
- **Cut-outs.** `figure(pose, h, {seed})` paints a worker waist up from below, in hard light from the side, and cuts him out with a rim of paper: `'hero'` (the sledgehammer on his shoulder, looking up), `'swing'` (the hammer drawn back over his head), `'strike'` (bent into the blow). The figure is a relief lit like a photograph: masses with their own rounding, folds and seams in the cloth, the shade the cap throws on the face, contact shadows where an arm lies on the chest. It is painted once per size and cached; paste it with `paste(g, img, {x, y, ax, ay, rot, scale, flip, u})`, which lays its shadow on the paper. Two poses swapped on the beat make a worker hammer.
- **The print.** `S.print({grain, hal, soft, weave, flicker, vig, con, lift, dust, white, black})` is one WebGL2 pass: the gate weave with the claw's jolt, a soft lens, halation from the bright paper into the darks, a flicker of a few percent, an S-curve, two scales of grain, the blacks lifted to a warm brown as on an old print, a vignette, and fades to paper (`white`) or to black (`black`). Before the pass, `dust` lays specks, now and then a hair in the gate for about a second and a scratch for a few. Everything of the film changes twelve times a second (`stepAt(time)`).
- **Type.** `kit/type.js` sets and prints type into the sheet, so it takes the grain and the weave: `setType({text, x, top, w, max, min, lines, angle, ...})` fits it in Anton capitals (`*word*` marks the accent); `printType(g, T, time, {at, dur, stagger, from, color, accent, out})` slams each line in along its baseline with a short smear, the accent in red or reversed out of a red band (`accent: 'band'`); `kickerBand(g, K, time, {at})` shoots out a black band and prints the kicker on it in paper; `setNumber(str, show, ...)` sets figures in fixed slots for a count; `ghost(el, T)` lays the transparent HTML stand-in (`.ghost`, `data-prop`) for Studio and `typeBox()` gives the actor.

## Shapes, light and the diagonal

- Build every picture on one diagonal: a beam behind a figure, a ray from a vanishing point, a parapet the workers stand behind, a stair of windows climbing to the right, a band the name runs on. Text blocks and windows tilt with a small axis angle (about −0.05 rad) so even the quiet parts lean.
- Few, big shapes: one disc, one or two beams, one ray, a parapet. They are flat ink, never outlined, never gradients. The disc is the sun of the sheet, red on paper (black on red in the outro).
- A photograph is either a cut-out (a figure, with its paper rim and a shadow on the sheet) or a window (footage inside a quad or a circle cut on the axis, with a black frame). Do not mix them in one shape, and keep cut-outs whole: hide a waist under a parapet, a beam or the frame's edge, never leave it floating.
- The light in the photographs is hard and low, from the side: lit flanks, dark cores, cast shadows. Push the contrast; these are gravure prints, not soft studio photographs.
- Scale is the drama. A worker's head may fill a third of the frame; a column of workers recedes on the diagonal into a vanishing point; a number is as tall as the frame allows.

## People, places and things

- People are generic workers from below: a cap, a work shirt, a sledgehammer, a face in profile with the eyes in the shade of the cap. They are never a real person, never a portrait, and no face is drawn in detail. A crowd is the same cut-out repeated, smaller and smaller along the diagonal, hammering in a canon.
- Machines are the actors of the montage: a spur wheel and its pinion, driving wheels and their coupling rod, a crane's lattice against cloud, chimneys with their smoke, the whole works across the yard. They are invented, generic and of their time; no maker's plate, no logo, no known building.
- Topics become things of the works. A number is a meter: huge red figures counting beside a round port onto the wheels, ringed by a gauge whose red sector runs with the count. Steps are shutters on a stair that fly open on each beat. A chart is girders standing on a black ground, a red sun rising behind the one that matters. A place is the works across the yard in a wide window. The signature block is the cut itself: two shots on a diagonal split, cutting on the beat, a word of the line slammed in on each cut.
- No emblem, no flag, no star, no hammer-and-anything symbol, no political slogan, no copy of a known poster or film shot. The sledgehammer is a tool in a worker's hand, never a sign.

## Type

- Anton (bundled, OFL) for everything that is read: titles, sentences, captions, labels, values and figures, always in capitals (`toLocaleUpperCase('de')`), tight leading (0.96–1.04) and a hair of tracking. Jost 700 (bundled with the app) in spaced capitals (tracking 0.22 em) for kickers and the thanks, on black bands; Jost 500 in sentence case for the one detail line of a place. The main face follows the film's font when the user picks another one in Studio.
- Type is black on paper, paper on black, or paper reversed out of red. The accent (`*word*`) is red on paper, or a red band with the word in paper (`accent: 'band'`); on a red ground the accent is black.
- Sizes in vmin: titles 10.5–15.5, sentences 7.8–10, captions 6.2–8, place names 8.6–11, montage words up to 19, figures up to 40; step labels 3.1–4.2, values 4–6, ground labels 2.8–3, details 2.9–3.6, kickers 2.2–2.4, never under 1.6.
- Keep 5 vmin clear at the edges. Words never stand over a photograph's busy middle: on paper, on a band or on the black parapet.

## Motion

- Things slam. Beams shoot in along their length, discs grow from their centre, windows and cut-outs slide in from the side, each with a hard ease and a tiny rebound (`E.slam`), in 0.3–0.45 s. Lines of type slam in along their baseline one after the other, 0.1 s apart, smearing a little on the way.
- The first frame is the poster: shapes, photographs and the title are already in place when the clip starts, because everything starts its slam before 0 s. What follows arrives on the beat: a shutter opens every 0.75 s, a girder rises every 0.09 s, a word lands every beat.
- The beat is 0.5 s unless the music says otherwise. Hammers rise and fall on it in a canon, shots cut on it, and a blow lands with a two-frame jolt.
- Inside the windows the footage runs (wheels turn, smoke drifts, the trolley travels on the crane); the camera creeps in by 3–5 % over a scene. Nothing floats or drifts on the sheet itself.
- The film lives at twelve a second: grain, weave, flicker and dust change on every frame of the print; a hair stays about a second, a scratch a few.
- Leaving: with `out`, a black band sweeps across the sheet while the type slides off the way it came (the outro then runs out to black). With `out` 0 everything holds to the cut, which is a hard cut.
- Every scene is a pure function of time and seed: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening poster: a worker from below with the sledgehammer on his shoulder, cut out before a red disc, a black beam behind him along the handle; the title in black capitals with its accent reversed out of a red band; a window under it shows a spur wheel turning | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside a column of workers receding along a black parapet into the point of a red ray, their hammers rising and falling one after the other on the beat | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure in huge red capitals counting like a meter; beside it a round port onto a locomotive's driving wheels, ringed by a gauge whose red sector runs with the count; a black beam; the label under it | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as a stair of black shutters on a red diagonal; on each beat one flies open on its footage (stacks, gears, wheels, crane), its numeral rises and its words slam in under it | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as riveted girders standing on a black ground in front of a black beam, rising one after the other; values on black plates on their heads, labels in paper along the ground, a red sun behind the highlighted girder | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place: the works across the yard in a wide window on the axis, furnace and stacks smoking, a second window with a crane pasted over its corner; the name in paper on a red band, the detail under it | `kicker`, `name`, `detail`, `out` |
| `blocks/montage.html` | Signature: the frame split on a steep diagonal into two shots that cut on the beat, one side and then the other (gears, a worker on red, the works, the wheels, the crane); one word of the line slams in on each cut on a black or red band; then the whole line stands while the shots go on cutting | `line`, `beat`, `out` |
| `blocks/outro.html` | The answer to the title: a red sheet with a black disc, the worker turned towards the words; the closing line in paper with its accent in black, the thanks on a black band; on `out` a black band sweeps across and the film runs out to black | `kicker`, `line`, `sign`, `out` |

The poster is complete in the first frame; the steps open one shutter every 0.75 s (all four by about 2.5 s), the chart is standing by 0.5 s, the montage needs one beat per word plus two beats for the whole line. Give a block 4–6 s, the montage `beat` × (words + 3) s. Copy a block into `scenes/` and change it freely: choose the diagonal first, then the photographs, then the type.

## Kit

| File | What it holds |
| --- | --- |
| `kit/sheet.js` | `Sheet` (`begin`, `dust`, `print`), ink (`band`, `bandPath`, `disc`, `wedge`, `inkFill`, `inkStyle`, `INK`), paper, `cutout`, `paste`, `windowQuad`, `slantQuad`, `bounds`, tones (`tone`, `rgb`, `rgba`), time helpers (`ramp`, `E`, `stepAt`, `wobble`, `rng`, `clamp`, `lerp`, `smooth`), `canvas`, `cached` |
| `kit/photo.js` | Footage `gears`, `wheels`, `lattice`, `stacks`, `works`, `sky` (`FOOTAGE`), `shot`, `porthole`, `girder`, the cut-out workers `figure('hero' / 'swing' / 'strike', h)`, `smoothPath` |
| `kit/type.js` | `setType`, `printType`, `kickerBand`, `setNumber`, `printNumber`, `ghost`, `typeBox`, `runs`, `plain`, faces `DISPLAY`, `LABEL` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `count` and the shared motion helpers |
| `kit/theme.css` | Tokens, the faces, `.film` canvas, `.ghost` stand-ins |
| `kit/fonts/` | Anton (latin and latin-ext) and the OFL |

A new scene: in a memoised setup, `new Sheet($('cv'), { width, height, seed })` and any cut-outs (`figure(...)`); every frame `S.begin(time)`, the ink shapes, the windows (`shot(...)`), the cut-outs (`paste(...)`), the type (`printType(...)`), then `S.print({ dust })`; place the stand-ins with `ghost()` and return `{ actors }`.

## Don't

- No third colour, no gradient fills on the sheet, no tints of red: black, one red and the paper. The photographs are the only greys.
- No clean digital photographs: every picture has hard light, shadow and grain, and is painted in the ink's own scale.
- No cut-out without its paper rim, and no figure cut off in mid-air.
- No emblem, flag, star, slogan or political sign; no copy of a known poster, photograph or film shot; no real person; no maker's name or logo on a machine.
- No serif, no script, no lower-case headings; no red word on a red field.
- No gentle fades, floats or wobbles on the sheet. Things slam and cut on the beat; only the footage in the windows and the camera move continuously.
- No frozen print: grain, weave and flicker always run.

## Pitfalls

- The first workers were drawn as vector shapes with an airbrush and read as mannequins with glowing outlines. They are reliefs now: masses with their own height, lit with a hard terminator, with contact shadows and cast shadows; only then do they read as photographs.
- An arm built from an upper arm and a forearm stacked at the elbow showed two round log-ends. The sleeve is one stroke from shoulder to wrist, bent at the elbow.
- A crumple pressed into the shirt made leopard spots. Cloth gets a low, broad crumple and a few drawn folds.
- Large ink solids showed round blotches like out-of-focus light. The mottle of the ink is fine and low.
- A red number crossed by a black beam lost its middle; a red value on a red sun vanished. Beams run clear of the type, and the highlight's value stands on a black plate.
- Chimneys drawn converging from below looked like leaning poles in a wide window. Wide windows get the works across the yard; steep views of stacks only in tall windows.
- In the square title the hammer head ran into the kicker. The square sets the text lower and narrower than the wide one.
- In the tall title and outro the cut at the worker's waist floated in mid-frame. A black beam or the paper band runs across it.

## Lineage

Inspired by the Constructivist Montage style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
