# cel-anime-80s: art direction

An episode of a television anime from the late eighties, seen on a worn film print. The backgrounds are painted once in poster colour and only slid under the camera: airbrushed dusk skies that run from deep violet through rose to a hot orange horizon, banks of cloud lit from below, cities of crisp, ruled towers with hundreds of lit windows, rain-black streets that mirror their signs. The people are cels laid over the paint: every shape one flat colour, one hard-edged shadow away from the key light, sometimes one hard highlight, a thin rim of the back light, and a line a shade darker than its fill. Light shines through the picture: windows, signs, the sun and the moon glow past their edges with a warm halation, the grain crawls, the frame weaves a little in the gate. A cast of three original characters (Aki, Ren and Mio) acts in every block: they stand, talk with their mouths flapping on the vowels, point, wave, shrug, take a surprise, walk and laugh, on twos, as the studios of the time drew them. The era's own devices come with them: focus lines and the impact frame, the freeze frame that ends an episode, a place name typed on a letter at a time, rain in a cycle of three drawings. For music videos, trailers, nostalgic stories and explainers that want a cast.

Beside its neighbours this one is drawn and acted. In `neon-tubes` the signs are the subject: bent glass, electrodes and clips on a real wall, words that strike like gas. Here a neon sign is one painted thing among many in a painted city, and the subject is people in it. `pixel-rpg` is a game on a television, small hard pixels in a fixed palette, sprites on a step and the game's windows round every word; here every edge is a smooth painted curve, the motion is drawn animation on twos, the type is a title cel or a subtitle, and the picture is a film print, never a screen.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Choose the light source before painting an exterior. `paintBuildings()` adds a shadow plane and a stepped antenna at skyline scale. In `paintRainStreet()` the lanterns and their reflected studs share the shops’ vanishing point. Hold the background plate, then animate drops and the lead on separate cels. Check the lead’s eyes at the brightest exposure and at phone size.

## The frame test

Pause any frame. It must pass for a still taken off the print of a 1980s TV episode: a painted background with soft airbrushed gradients and hard, ruled architecture; characters as flat cels, each shape one fill, one hard-edged shadow, coloured lines and no gradient; long faces with a pointed chin and large almond eyes with two catch lights; light that blooms past what emits it and nowhere else; grain over everything, and nothing in the print darker than the film's black. One person or two carry the frame, their faces large enough to read the expression on a phone in 9:16 and 1:1. A frame fails if a character has a soft or gradient shadow, a black outline, a glossy 3D look or the face of an existing show; if the picture is clean and digital (no grain, no bloom, black blacks); if something glows that has no light in it; if the type looks like a website; or if the smallest word cannot be read at 1080p.

## Palette

The sky and the night are in `kit/theme.css` and `MOODS` (`kit/world.js`); the colour of light on the cast is in `LIGHTS` (`kit/cast.js`).

| Token | Value | Role |
| --- | --- | --- |
| `--zenith` / `--dusk-violet` / `--dusk-rose` / `--horizon` / `--sun` | `#160f3c` / `#4b2373` / `#c23f78` / `#ff8a4a` / `#ffd98c` | The dusk sky from the top of the frame to the sun. `--zenith` is the background in `video.json`. |
| `--night` | `#0c0d2b` | The night sky and the dark of the stage before the plates are laid. |
| film black | `#0d0a1f` | The darkest a print gets (`S.end()` lifts everything to it); fades go to it. |
| `--window` | `#ffc761` | Lit windows by the hundred, with `#ffe1a0`, `#ffb24e`, a pale blue and a pale pink among them. |
| `--neon-pink` / `--neon-cyan` | `#ff3f8e` / `#43e2ff` | Neon on the street, the outer line of a title cel, the accent of a title, tags. With `#ffd23f` and `#b46bff` the four colours of the steps' signs. |
| `--line` | `#2a1238` | The keyline of type and props: a dark violet, never black. |
| `--cream` / `--gold` | `#fff3d6` / `#ffbf3c` | The two halves of a title cel's fill, the subtitles, the chosen value. |
| `--accent` | `#ff3f8e` | The `*word*` in a sentence (blocks may use gold or cyan instead, as their props say). |
| `LIGHTS` | `day`, `dusk`, `night`, `neon`, `sunset`, `backlit` | What a shot's light does to the cast: the key tint, the colour of the hard shadow, the rim (orange at dusk, pink at night, cyan under neon, gold against the sun) and the skin's two tones. |

Every scene is a time of day and keeps to it: dusk (violet to orange, warm rims), sunset (the low sun in the frame), night (indigo, pink and cyan neon, gold windows). The cast's colours are not repainted per scene; `LIGHTS` multiplies them, so the yellow bomber is golden at sunset and olive-violet at night, as a colour stylist would have painted the cels for that scene.

## The medium, and how the kit makes it

- **The stage.** `stage(canvas, {width, height, seed, type})` in `kit/cel.js` sets up one scene; `S.F` tells the format (`wide`, `tall`, `square`) and `S.u` is 1 vmin. Every frame starts with `S.begin(time, {x, y, z})`, the camera in world px (origin at the centre of the frame) and its zoom, and ends with `S.end()`, which develops the print.
- **Background plates.** `plate(key, w, h, paint)` paints a background once per size into two canvases: the colour and its light. A painter gets `(g, e, R)`: the colour context, the light context at a quarter of the size (pre-scaled, so it draws in the plate's px) and a seeded generator. Whatever is drawn into `e` glows: windows, signs, the sun, the moon. `S.plate(p, {x, y, par})` lays it under the camera with a parallax `par` (the sky about 0.15, the far city about 0.45, the set 1). `world.js` holds the painters: `paintSky`, `paintSkyline`, `paintBuildings`, `paintRooftop`, `paintBokeh`, `paintStreetSide`, `paintRainStreet`, `paintSign`, `paintTrain`.
- **Cels.** `S.cel(fn, {par, sweep, alpha, glow})` draws a cel layer: whatever `fn(g)` draws hides the light behind it, as an opaque cel does. `sweep` passes a band of light or shadow across the cel only (a pole's shadow sliding over two passengers). Inside, `cel(g, shape, {f, s, so, sh, h, ho, hi, rim, l, lw})` paints one shape the way an inker and painter did: the fill, the hard shadow as the crescent the shape leaves when it is shifted toward the light (`so`) or as extra shapes (`sh`), a hard highlight the same way, a rim of the back light, then the coloured line. `stroke()` draws a line; `path()` makes smooth outlines whose points can be marked sharp.
- **Light and the print.** `S.light(fn)` adds light that is not on a plate (a blinking aviation lamp, a sign that stutters, a beacon). `S.end({bloom, grain, weave, vignette, impact, flash, fade, mono, tint})` blurs the light twice, warms the wide halo toward orange and adds it to the picture; lifts the blacks to the film black; lays grain that changes with every drawing; shifts the canvas and the type together by a pixel or two per drawing (the gate weave); and darkens the corners. `impact: 1` prints the frame as its negative, `flash` burns it toward white, `fade` takes it to black, `mono` and `tint` wash it into one hue for a freeze frame.
- **What the era draws.** `focusLines()` rushes thin wedges at a point, `streaks()` slides speed lines across a band, `rain()` and `splashes()` draw rain and its rings, each as a cycle of three drawings on twos; `glint()` is the four-pointed star on a title or a lens; `airbrush()`, `vgrad()` and `brushwork()` are the background painter's tools.
- **The cast.** `kit/rig.js` is the skeleton and the acting; `kit/cast.js` draws it. `perform(script, time, buildOf(who))` acts a script of beats and returns a pose; `drawFigure(g, pose, who, {x, y, k, flip, light, time, bust})` draws it as cels at `(x, y)` (the feet), `k` px per unit (a figure is about 100 units tall, the eyes about 90 units above the feet), mirrored with `flip: -1`, lit by a `LIGHTS` entry, and returns its box. Heads are built facing us and turned by projecting each feature over an egg-shaped head, so one face holds from the front (`look: 0`) to three-quarter (`look: 1`).
- **Type** is HTML over the canvas in `.type`, set by `kit/telop.js` and placed with `at()`; the gate weave moves it with the picture, so a title cel sits on the film rather than floating over it.

## Shapes, line and light

- Characters: every shape a flat fill with one shadow shape cut hard along the side away from the key light, a highlight only where a surface would shine (hair's one band of shine, a jacket's shoulder, the lens of a pair of glasses), a rim of the back light along the other edge, and a line a shade darker than the fill: violet-brown on skin, deep indigo on hair, never black. Folds are hard wedges of shadow under an arm and above a belt.
- Backgrounds: gradients and airbrush belong here and only here. Skies are smooth, clouds are flat banks with lit undersides and a bright rim, buildings are hard-edged blocks with a lit edge toward the glow and window grids set by hand, a dry-brush stroke catching a corner. Far things go into haze (lower contrast, toward the sky's colour); near things are darker and sharper.
- Light is painted on the plate and glows on the print: a window is a flat warm rectangle on the plate and a blur of light on film. Neon signs are a white core with a coloured edge and a coloured spill on the wall. A wet street mirrors its lights in long vertical smears broken by ripples.
- Lines in the background are not inked: edges are where two colours meet. Only the cels (cast and props) have lines.
- The light of a scene comes from somewhere you can see or guess: the low sun in the train's windows, the street's signs, the city's glow under the clouds. The cast's `LIGHTS` model matches it, rims included.

## People, places and things

- **Aki** is the lead: a dark violet bob with pointed locks and a band of shine, amber eyes, a yellow bomber over a striped tee, teal ribbing, headphones round her neck, navy trousers and white trainers. She is quick and warm: she talks with her hands and laughs easily.
- **Ren** is the cool one: spiky chestnut hair, blue eyes, a long blue coat, a coral scarf, a belt, brown boots. He stands with his hands in his pockets, answers with a smug smile and can be startled.
- **Mio** is the clever one: a crimson ponytail, green eyes behind round glasses, a white lab coat over a teal top and a yellow tie. She points things out, thinks with a hand at her chin and gets excited about a number.
- Proportions are the era's: about seven heads tall, long legs, square padded shoulders, small hands. The expressions are drawn, not morphed: `FACE` holds `neutral`, `smile`, `happy`, `laugh`, `surprised`, `shock`, `angry`, `sad`, `worried`, `determined`, `smug`, `thinking` and `wince`, each a set of brows, lids, pupils and a mouth, with blushes and a drop of sweat where the era drew them. Eyes go wide with small pupils for a shock and shut into arcs for a laugh.
- **Places** are the city's: a rooftop at dusk over a sea of lit windows (`paintRooftop`), a skyline at any hour (`paintSkyline`, `paintSky`), a street of small shops at night side on, with awnings, lit shelves, signs and wires (`paintStreetSide`), a street in the rain seen down its length, with a bridge and a train at the far end (`paintRainStreet`), a commuter train at dusk with the city sliding past its windows (`paintTrain`), the city out of focus behind a close-up (`paintBokeh`).
- **Things** are the city's too: neon signs in words of the film's language (BAR, CAFÉ, HOTEL, KINO, 24H, NUDELN), aviation lights blinking on the towers, a flock of birds, power poles, a clear umbrella beaded with rain, straps swaying in the train, searchlights, a big moon, a shooting star.
- A scene has one place, one to three of the cast, and one thing that happens.

## Type

- Kanit Black Italic (bundled in `kit/fonts/`, SIL OFL 1.1) for the title cel, big numbers, values on a chart and a place's name: a heavy, slanted, rounded grotesque like the logos painted on title cels. Jost (bundled with the tool) in 500 and 700 for subtitles, steps, tags and labels.
- The title cel (`setLogo()`, `.logo-stack`): capitals in three stacked copies, a magenta outer line with a short glow, a dark violet keyline and a fill split at half height by one hard edge, cream over gold (the `*word*` pale cyan over cyan). It is written on by a hot wipe and a sheen crosses it. Sizes run from about 11 vmin (9:16) to 17 vmin (16:9), in up to three lines.
- Subtitles (`setTelop()`, `.telop`) are cream Jost 700 with a dark keyline, balanced into at most two to four lines, the `*word*` in pink, gold or cyan; 8 to 10 vmin for a statement, 4.6 to 5.6 vmin under a dialogue. Tags (`.tag`) are slanted cards with widely spaced capitals at 2.3 to 2.9 vmin: an episode number, a speaker's name, the time of a place. Numbers are 30 to 34 vmin.
- German first: every face and every block is set and checked with umlauts and ß.
- Three sizes in a frame at most. Words go where the picture leaves room (the sky, the top of the frame, under the speakers), never over a face.

## Motion

- **On twos and threes.** The cast moves on twos (twelve drawings a second): `perform()` holds the clip time on the drawing. Mouths and blinks change on threes (eight a second); a blink is three drawings (half, shut, half) at seeded moments about every three and a half seconds. The camera, sliding backgrounds, light sweeps and a train going by move on ones, as the camera stand did. Hair and coat tails flutter in a cycle of four drawings.
- **Talking.** A line is spoken at 14 to 15 letters a second; each mouth drawing comes from the letters spoken in it: open for a, wide for e and i, round for o and u, shut on consonants and at punctuation. A hand beats on the stress (`gesture`), a nod lands the last word, the listener nods halfway through and reacts at the end.
- **Acting.** A point is a pull back (0.08 s), a strike past the mark (0.12 s) and a settle (0.14 s). A take (`surprise`) crouches on the drawing before, springs up with the arms out and holds; `shock` leans back with sweat. A wave swings the forearm about one and a half times a second. A walk is a cycle of 0.9 s with a stride of 30 units, and the block moves the figure by `walkSpeed()`, so the feet never slide. Faces switch on the drawing; they do not fade.
- **The era's devices.** A number counts on twos and lands on one negative drawing (the impact frame) with a three-tenths-of-a-second jolt of the camera on ones. A sign stutters on, off, on, on, off, off, on in drawings on twos. A place's name types itself a letter a drawing. Rain, splashes and focus lines cycle three drawings on twos. An episode ends on a freeze frame: the picture holds one drawing, flashes once, washes into one hue, and the sign-off is written on over it; after the freeze nothing moves, not the grain's weave nor the cast.
- **Entrances and exits.** A block opens on its picture, as a cut does; the type arrives on its own beat (a wipe, a pop, a letter at a time, word by word with the voice). `out` is the second at which the scene leaves: the print fades to the film black in about 0.4 s, the type with it.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. Plates and set lines are cached by size and props only; grain, weave, rain and blinks are seeded per drawing. Any second rendered after any other, in either order, gives the identical frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening of an episode: a rooftop at dusk over the city, the sun going down, aviation lights blinking, a flock crossing; Aki stands in the wind with her back half to us, the title cel is written on by a hot wipe (0.3–0.85 s), a sheen and a star cross it, and she turns to us (1.6 s) and smiles. The camera pushes in on ones | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence, said to camera: a close-up at night against the city thrown out of focus; the words come up as they are spoken from 0.45 s, a hand beats, a nod lands the last word; the speaker's name on a tag | `text`, `name`, `who`, `out` |
| `blocks/number.html` | A number as a reveal: focus lines rush at it on a hot ground, it counts on twos and lands at 1.4 s on an impact frame with a jolt; the cast member beside it does a take; what it counts pops up under it | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `who`, `out` |
| `blocks/steps.html` | Four steps as a walk down a shopping street at night: the camera trucks with the walker, power poles slide past in front; each shop's sign stutters on as she reaches it (0.7 s, then every 2 s) and the step joins the list; at the last sign she stops, turns and waves (about 7 s) | `kicker`, `step1`–`step4`, `who`, `out` |
| `blocks/place.html` | A place, established: a street in the rain in one-point perspective, a member of the cast under a clear umbrella in front, a train crossing the far bridge, one sign stuttering on; the name types itself on from 1.6 s (a long one takes two lines), the time drops in, the figure turns to us | `place`, `detail`, `who`, `out` |
| `blocks/chart.html` | Up to eight values as towers of a skyline at night under a big moon, built floor by floor on twos from 0.5 s, 0.28 s apart, windows lighting as they rise, the numbers counting with them; the highest (or `highlight`) wears a neon crown, a beacon and two searchlights, and a member of the cast points at it with a surprised face | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `who`, `out` |
| `blocks/outro.html` | The end of an episode: up to three of the cast on a roof at night; a shooting star crosses (0.9–1.4 s), one points, the others wave and cheer; at 2.5 s the picture freezes, flashes and washes pink-violet, and the sign-off and the next episode's tag are written on | `title`, `sub`, `who`, `out` |
| `blocks/dialogue.html` | Signature: two of the cast talking on a commuter train at dusk, the two-shot of a thousand episodes. The city slides past the windows on ones, the poles' shadows sweep across the two, straps sway on twos, the car rocks on the rail joints; each line runs as a subtitle under the speaker's name while the mouth flaps on the vowels; the listener nods, then reacts | `name1`, `line1`, `name2`, `line2`, `who1`, `who2`, `out` |

`who` takes `aki`, `ren` or `mio` (the outro a list of up to three); an empty `who` leaves the number, the place and the chart without a figure. `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.5 s before the clip ends. Give the title 5 s, the statement 0.45 s plus its letters at 14 a second plus 1.5 s (5–6 s for a sentence of about fifty letters), the number 4–5 s, the steps 9 s, the place 6 s, the chart 5–6 s, the outro 5–6 s, and the dialogue 1.3 s plus both lines' letters at 14 a second plus 1.5 s (9 s with the defaults). Copy a block into `scenes/` and change it freely: its pictures are examples of the medium, not a template. A new scene starts from its place and its hour, then who is in it and what they do.

## Kit

| File | What it holds |
| --- | --- |
| `kit/cel.js` | The medium: `stage()` (`S.begin`, `S.plate`, `S.paint`, `S.cel`, `S.light`, `S.end`, `S.toScreen`, `S.zoomAt`, `S.F`, `S.u`), `plate`, `cel`, `stroke`, `path`, `poly`, `circle`, `oval`, `ribbon`, `flutter`, `crescent`; `focusLines`, `streaks`, `rain`, `splashes`, `glint`; `airbrush`, `vgrad`, `brushwork`; `PAL`, `rgb`, `hex`, `mix`, `mul`, `rgba`; `canvas`, `cached`, `rng`; type `metrics`, `capTopIn`, `at`; re-exports `clamp`, `lerp`, `hash`, `TAU`, `E`, `held`, `drawingAt` |
| `kit/rig.js` | The cast's skeleton and acting: `perform`, `ACTIONS` (stand, walk, point, wave, cheer, shrug, think, gesture, pockets, hold, nod, surprise, shock, laugh, slump, resolve, look, face), `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`; `E`, `ramp`, `held`, `drawingAt`, `hash`, `noise1` |
| `kit/cast.js` | The characters in this medium: `CAST` (aki, ren, mio), `castOf`, `buildOf`, `LIGHTS`, `colours`, `drawFigure` |
| `kit/world.js` | The painted places: `MOODS` (dusk, night), `paintSky`, `paintSkyline`, `paintBuildings`, `paintRooftop`, `paintBokeh`, `paintStreetSide`, `paintRainStreet`, `paintSign`, `paintTrain` |
| `kit/telop.js` | Type over the film: `setLogo`, `logoSize`, `setTelop`, `wordTimes`, `setText`, `words`, `balance`, `breakLines`, `capOf` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `between`, `ease`, `interpolate`, `random` and the rest of the shared set |
| `kit/theme.css` | The palette as tokens, Kanit, the title cel (`.logo-*`), `.telop`, `.tag`, `.label`, `.caption`, `.num`, `.val`, `.wipe`, `.glint`, `.steps`, `.placecard`, `.sub` |
| `kit/fonts/` | Kanit Black Italic, latin and latin-ext, with its licence |

A new scene: in `once()`, `const S = stage(canvas, {width, height, seed, type})`, read `S.F` for the format, paint its plates with `plate()` and the painters in `world.js`, and lay out the cast with `k` = the figure's height in px / 100. Every frame: `S.begin(time, camera)`, the plates back to front with their parallax, light with `S.light()`, the cast with `S.cel(g => drawFigure(g, perform(script, time, buildOf(who)), who, {...}))`, `S.end()`; then set the type and place it with `at()`. Return the cast and the texts as `{ actors: [...] }`, converting the figure's box with `S.toScreen()`. Give every scene its own seed.

## Don't

- No character, costume, vehicle, robot, city or logo from an existing anime or manga, and no look-alike: no famous motorbikes or mecha, no heroes of famous films or series, no studio mascots. Aki, Ren and Mio are the cast; new characters are new designs in the same grammar.
- No Japanese text or imitation script on signs and titles; the words are in the film's language.
- No gradient, airbrush or soft shadow on a cel, no black outline, no gloss, bevel or 3D shading on a character. Gradients belong to the painted background.
- No glow without a light: bloom comes from what is drawn into the light layer, never a filter over a character or the type.
- No video-tape look: no scanlines, colour bleeding, tracking noise or timecode. This is a film print.
- No smooth, tweened acting: the cast moves on twos, faces switch on the drawing, and only the camera and the light move on ones.
- No glass tubes, brackets and brick walls as the subject (that is `neon-tubes`), no pixels, sprites or game windows (that is `pixel-rpg`).
- No more than three of the cast in a shot, and no face too small to read in 9:16.

## Pitfalls actually hit

- The night street first had pastel shop windows that blew out on the print, a walker too small to read and a list over the lit signs. The street is now painted at night with warm, shelved windows, the walker stands 0.38 of the frame's height in 16:9 (0.27 in 9:16, where a fifth was too small for her face to read), and the list sits top right in 16:9, away from the sign she reaches.
- The camera jumped back when the walker stopped. After the stop it now drifts on by an exponential ease and settles; poles in front are placed so none stands near her when the camera rests.
- The clear umbrella floated beside its holder and its hook read as a blob. It is hung from the far hand with its apex over the head, smaller, without the hook.
- Reflections on the wet road drawn as rows read as scanlines; they are long vertical smears broken by ripples. Lamp pools painted flat looked like beige paper; they are airbrushed.
- The same sign word stood twice side by side; the words are shuffled per street.
- The rule under a place name was as wide as the card; the name is an inline block and the rule takes its width.
- On the chart, a full moon blew out and crowded the values, and the towers sank into the skyline. The moon is dimmer and off to the side, the far city is pushed into haze and the towers have keylines. Window light drawn below the ground bled through it, so the light layer is cleared there; the crown waits until its tower tops out.
- `E` in `rig.js` has `linear`, `inCubic`, `outCubic`, `inOutCubic`, `inOutSine` and `outBack`, nothing more; an `E.outQuad` broke a block.
- Three of the cast in a row on the roof looked like a police line-up; the middle one now stands nearer the camera and the others a step back. A laughing fist read as a punch; that character waves.
- In 9:16 the train's figures and the chart's pointer came out too small; they have their own sizes in the tall layouts. In 1:1 the number's label ran into Ren's hair and moved right.
- Aki's white tee read as bare skin under the dusk and backlit models; it is striped now.
- A preview frame caught a blink; pick stills between blinks.

## Lineage

Inspired by the 80s Cel Anime style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/cel.js` adapt its MIT code.
