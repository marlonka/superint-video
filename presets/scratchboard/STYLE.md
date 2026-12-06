# scratchboard: art direction

A film scratched out of a black board. The board is white clay under a coat of black ink, and every picture is made by taking ink away: a blade draws light, never shadow. Strokes follow the form they describe, round a moon, along a slope, down the feathers of a breast, and they are widest and closest where the light is strongest, so a lit face reads as dense white strokes, a shaded face as a few hairlines, and the dark as untouched black. Every silhouette has a thin rim of light on the side toward the moon; where the light gives out, the strokes break into flecks. One transparent amber ink is laid over some scratches: an animal's eyes, the sun at the end of the night, the marked word. The camera never cuts. It travels on through moonlit country in one long take, holding a while at each place without ever stopping, and the knife works just ahead of it, so everything is scratched out of the black as it comes into view, the far sky first and the near things last; at the end of a film the ink is brushed back over the board. The pictures are night landscapes and their animals, built from their own geometry: a full moon and its halo, ridges with sharp summits, lakes with the moon's path, conifers, reeds and bulrushes, an eagle-owl on a snag, geese crossing the moon, stepping stones in a stream, the sun on the sea's rim. For journeys, wildlife, landscapes, nights outdoors and any calm film that should feel like a walk with a lantern.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a scratchboard under a lamp: a matte black board with every light in the picture cut into it as separate white strokes, and you can follow single strokes with the eye. Strokes swell and taper; their width is the light. The light comes from the moon or, by default, the upper left: lit faces are dense with strokes, the faces turned away stay black, and every near shape that stands against a brighter one is a black silhouette with a hair of light along its lit edge. White is chalky and warm, never paper-white, and it sits a little below the black, so each stroke shows the groove the blade left: a hair of shadow along one wall, a glint along the other. Amber appears in at most two places in a frame. Type is scratched into the same board: a sharp serif in the clay's white, the marked word in amber, small lines in spaced capitals, each in a quiet room of black so it stays legible across the room at 1080p. A frame fails if any area is a flat white fill or a soft gradient, if strokes are all one width, if a mass is grey instead of strokes on black, if the white is pure or blue, if lines are ruled like a screen or a barcode, if there is a drop shadow, a glow round type, a coloured background or more than one accent, or if the picture is a recognisable illustration, poster or film still.

## Beside its neighbours

`woodcut` also takes light out of black, but with gouges in a block of wood that is then printed: bold masses, the chatter of the grain, the paper's tooth; here there is no print and no paper, the board itself is the picture, and the white is made of fine strokes that model the form. `engraving` builds tone from black lines on cream paper, crossed into lozenges in the dark; here the logic is the other way round, white lines on black, and the darks are left alone. `chalkboard` writes and draws on a slate with chalk, a teacher's diagrams and smudges; here nothing is drawn on top, every white is a groove, and the subject is the night outdoors, not a lesson. Take `scratchboard` for journeys, wildlife, landscapes and night; `woodcut` for bold stories and posters; `engraving` for specimens and the history of science; `chalkboard` for explaining step by step.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--board` | `#141210` | The ink on the board, a black with a little warmth: the film's background |
| `--clay` | `#efe7d5` | The clay under it, a chalky warm white: every stroke and every letter |
| `--amber` | `#e9a03a` | The one transparent ink over the scratches: eyes, the sun, a marked tree, the marked word |
| `--ember` | `#d8643e` | A second tint for a fire or an ember, rarely |
| `--frost` | `#a9c3d6` | A cold tint for ice or a winter moon, rarely |
| `--accent` | `var(--amber)` | The marked word |
| `--font` | Gloock | Titles, statements, figures |
| `--font-small` | Jost 500 | Kickers, labels, the thanks |

`INK` and `PIGMENT` in `kit/scratchboard.js` hold the same colours for the canvas (`PIGMENT` adds moss and rose). A tint is laid with `tint()` and shows only on the clay; the black stays black. Black and clay carry the picture; amber marks one thing.

## The medium, and how the kit makes it

- **The knife.** `kit/knife.js` builds strokes as geometry, once per layout. A stroke is a list of points with a half-width at each (`mkLine`), filled as a ribbon, so it swells and tapers exactly as its light says. `runsOf(points, widths)` cuts a path into the runs where the width is above zero and tapers their ends; `widthAt(light)` turns a light (0 none, 1 the brightest) into a width. Shapes become `Region`s with a distance field; `TONE` fields light them (`TONE.inv` turns a tone of shadow into one of light). The stroke makers are `rule`, `flow`, `contour`, `cross`, `stipple`, `outline` and `stroke`; `clipLines` cuts strokes where something stands in front.
- **The cut.** `Plate` keeps the strokes in the order they are scratched: `add(name, strokes, {ink})` (ink 0 bare clay, 1 clay under the amber ink), `cut(name, t0, t1, {order, conc})` gives every stroke its moment inside the window (as added, by x or y, outward from a point, or a function of the stroke), and `draw(g, t)` fills the strokes made by t, a stroke being made growing from its start. Finished strokes are cached as paths, so a board of tens of thousands stays fast.
- **The board.** `board(canvas, {width, height, u})` in `kit/board.js` gives two 2D canvases (`P.scr` for the strokes, red for bare clay and green for amber-tinted clay, black paint erasing; `P.tint` for transparent inks) and one WebGL2 pass, `P.render(look)`, that makes the board: the matte ink with the streaks of its brush and a sheen under the lamp, the clay's grain, the groove of every stroke (shadow on the wall toward the light, a glint on the other, ragged walls where the clay crumbled), the inks on the clay only, a few crumbs of clay on the black, the film's grain stepping twelve times a second, the lamp's falloff, and at the exit the ink brushed back over from the left with a wet edge. The board's texture is fixed to the board, so it travels with the camera.
- **The long take.** `take(time, {speed, out, run})` is the camera's travel to the right, a steady drift that has been going since before the clip began; `layer(cam, travel, depth)` is the view of a layer `depth` away (0.1 the sky, 1 the subject, more than 1 the near reeds and trees), so near things pass faster. `print(P, layers, time, {cam, travel, extra, out, cover})` makes a frame: for each layer, far to near, its `mass` is painted black first (a near silhouette hides what lies behind it), then its strokes made by `time`, then `draw(P, t)` for things drawn live (geese); `extra(P, t)` adds the type. With `cover: false` the exit is the take running on: from `out` − 0.9 s the camera speeds up and carries the picture out; with `cover: true` the ink is brushed back over the board.
- **Motifs.** `kit/motifs.js` builds the night as groups of strokes with their masses: `moon` (a disc of close rings, maria where they thin, a few craters, a halo whose rings break up as the sky's level strokes come in over them; `moonGlow` is the same light for both), `sun` (rings in amber), `sky` (long level strokes, wavy and broken, wider toward the horizon and the moon, stars as flecks and crosses), `ridge` (a crest from noise, or sharp summits with `peaks`, cut in strokes parallel to the crest: a rim of light, then the faces toward the light), `water` (level strokes spacing out toward us, the moon's path widening, glitter at its edges), `pine` (a silhouette in drooping tiers, its lit edge rimmed, each tier's skirt and needles in strokes), `owl` (an eagle-owl: facial discs radiating from amber eyes, brows in a V, tufts of feathers, a breast of short strokes broken by streaks, folded wings, a rim of light), `branch`, `reeds` (blades and bulrushes), `goose` and `drawGoose` (a goose in profile, wings beating, drawn each frame), `stone` and `stream` (a current that parts round the stones and brightens in their wake), `burst` (rays) and `along` (a stroke whose width follows a light function).
- **Type.** `setType()` fits a text to a box in rows, `heading()` sets a kicker in spaced Jost capitals over a short scratched rule and the headline in Gloock, `scratchType(P, T, t)` scratches the letters one after another, each out of a few diagonal strokes that widen until it is solid, the marked word in amber, `scratchHeading()` does it for a heading, `hush()` keeps a feathered quiet room of black round each line, `ghost()` places the transparent HTML stand-ins for Studio and `typeActor()` gives the actor box.

## Shapes, line and light

- One light per picture: the moon where there is one, else the upper left. Strokes are widest where the light is strongest; nothing in shadow gets a stroke just to show its shape. Shape in the dark comes from the rim of light and from what stands behind.
- Strokes follow the form: rings round a disc, level strokes for sky and water, strokes parallel to a crest for a slope, short strokes down a breast, radiating strokes in a facial disc. Never hatch a form with straight parallel lines that ignore it.
- Every stroke tapers at both ends and breaks where the light falls below its threshold; long strokes break into dashes as they leave the light, which is how a halo hands over to the sky and how a lit face gives way to the dark.
- Near things are black masses with a lit rim, and they hide what lies behind them. A layered night (sky, range, hills, water, near trees) is what makes the long take read: each layer moves at its own pace.
- Closed rings (the moon, the sun, the eyes) start at a different angle each and run a little past their start, so no seam shows.

## People, places and things

The country at night: moon and stars, mountain ranges and wooded hills, lakes and streams, marsh with reeds and bulrushes, conifers alone or in stands, snags and branches, the sea's rim at dawn. Animals as they are seen at night: an eagle-owl on its perch, a skein of geese crossing the moon, and, drawn the same way, a fox, a deer, a heron or a hare if a brief needs one, always as a black mass with a rim of light and the lit parts in strokes along the fur or feathers, the eyes in amber. People appear as walkers seen from behind or as small silhouettes on a ridge, never as faces in close-up. Every motif is built from its geometry and its seed, so no two trees or ridges are the same; nothing copies a known illustration, poster or film.

## Type

- Gloock 400 (bundled, OFL) for titles, statements, figures and step texts: a high-contrast serif with sharp wedge serifs that look cut by a blade. One weight; the marked word (`*word*`) takes the amber ink, never an italic.
- Jost 500 in spaced capitals (tracking about 0.2 em) for kickers, units, labels and the thanks, at 2.2–3.2 vmin.
- Titles 9–15 vmin, statements 6–8 vmin, figures 26–36 vmin, step texts 3.5–4.8 vmin; nothing under 2 vmin.
- Words are scratched letter by letter, each out of diagonal strokes that widen until the letter is solid white (22–40 letters a second; a figure 3 a second). Each line of type sits in a quiet room: `hush()` paints a feathered black box behind it before its letters are scratched, so strokes never run through words.
- Umlauts and ß are in the bundled latin set; German numbers through `fmt()`.

## Motion

- The take never cuts and never stops. Every block drifts to the right at 0.8–3.2 vmin a second (faster in panoramas), the layers at their own pace, with a push of 1–3 % over the clip. The signature holds at each place and glides to the next in 2.4 s, eased.
- The knife works ahead of the camera and in an order a hand would choose: the moon first, then the sky outward from it, the far range, the water, the near things, the subject from its rim of light inward, eyes and flecks last. Most blocks are scratched by 2.5–3 s.
- Live things move with the take: geese beat their wings (about 2.4 beats a second) and cross the moon; nothing bounces or shakes.
- The exit: with `out` set, the take runs on (the camera speeds up for 0.9 s and carries the picture out to the left), or, in the outro, the ink is brushed back over the board from the left until it is black.
- The film's grain steps twelve times a second; the board's texture is fixed to the board. No CSS animation, no randomness at render time, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: an eagle-owl on a bare branch with the full moon behind its shoulder, ridges and pines under a sky of long strokes; the moon first, the owl from its rim inward, the eyes in amber last; the title scratched beside it | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence over a marsh at moonrise: the moon and its path on the water, a far shore, reeds and bulrushes standing black in front, a skein of geese crossing the moon as silhouettes | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure at moonrise: rays scratched out from behind a ridge, the moon's upper half and a few pines against it; the figure scratched digit by digit, the unit in amber capitals under it, the meaning after | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as stepping stones in a stream, the current parting round each stone; each stone carries its number in amber and the step is scratched beside it as the stone comes up (across the stream in 16:9, down the left in 9:16 and 1:1) | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Values as a stand of conifers on a ground line under a small moon: each tree as tall as its value, scratched from its foot up so it grows, the value over its tip, the label under the ground, the marked tree in amber | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as a panorama the camera travels past: a range with sharp summits under the moon, wooded hills, a lake with the moon's path, big conifers at the edges passing fast; the name and a detail in small capitals | `kicker`, `name`, `detail`, `out` |
| `blocks/longtake.html` | Signature, "one take": the camera travels through three places without a cut, holding at each and gliding on, the knife scratching each place as it comes into view: the wood with the owl on its snag, the lake with geese crossing the moon, the ridge with a lone pine against the moon; each place has its numbered caption, which stays where it was scratched and leaves with it | `kicker`, `title`, `stage1`–`stage3`, `pace`, `out` |
| `blocks/outro.html` | The end of the night: the sun on the sea's rim between two headlands, in amber, its rays and its path on the water; the closing line, the thanks in small capitals; the ink brushed back over at the exit | `kicker`, `line`, `sign`, `out` |

Give a block 6–8 s; the signature needs about three times `pace` (5.5 s by default, so 14–16 s). Set `out` to the moment the picture should leave, the clip's end or a little before it; with `out` 0 the picture holds to the cut. Copy a block into `scenes/` and change it freely: build the layers once in `once()`, give each group a window with `cut`, and make the frame with `print`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/knife.js` | Strokes as geometry: `Region`, `TONE`, `FIELD`, `rule`, `flow`, `contour`, `cross`, `stipple`, `outline`, `stroke`, `clipLines`, `runsOf`, `widthAt`, `mkLine`, `mkDot`, `Plate` (`add`, `cut`, `at`, `draw`), curves (`spline`, `ellipsePts`, `resample`, `bbox`, `tracePath`) and seeded noise (`rng`, `vn`) |
| `kit/board.js` | `board()`: the board, one WebGL2 pass for ink, clay, grooves, tints, crumbs, grain, lamp and the brushed exit |
| `kit/scratchboard.js` | `INK`, `PIGMENT`, easings `E` and `ramp`, `frame`, `camera`, `toScreen`, the take (`take`, `layer`), type (`setType`, `moveType`, `heading`, `scratchHeading`, `scratchType`, `scratchDur`, `hush`, `ghost`, `typeActor`, `typeBox`, `avoid`, `FACE`, `SMALL`), `tint`, `wobble`, `print`, `memo`, `fmt` |
| `kit/motifs.js` | The night: `moon`, `moonGlow`, `sun`, `sky`, `ridge`, `water`, `pine`, `owl`, `branch`, `reeds`, `goose`, `drawGoose`, `stone`, `stream`, `burst`, and `along`, `curveOf`, `tag`, `LIT` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup` and the shared motion helpers |
| `kit/theme.css` | Tokens, Gloock, `.canvas`, `.ghost` stand-ins |
| `kit/fonts/` | Gloock (latin and latin-ext) and its OFL |

A new scene: `const layout = once(({ width: W, height: H }) => { const F = frame(W, H); const P = board(canvas, { width: W, height: H, u: F.u }); const far = new Plate(); const M = moon(far, { … }); sky(far, { glow: M.glow, halo: M.halo, … }); far.cut('moon-disc', 0, 1, { order: [mx, my] }); /* nearer plates with their masses */ return { F, P, layers: [{ plate: far, depth: 0.12 }, { plate: near, depth: 0.6, mass }] }; })`; every frame `print(P, layers, time, { cam, travel: take(time, { speed: 1.6 * u, out: props.out, run: 0.5 * W }), out: props.out, cover: false, extra: (P, t) => { hush(P, Hd.T); scratchHeading(P, Hd, t); } })` with the heading from a memoised `heading(…)`, then `ghost()` the stand-ins and return `{ actors }`.

## Don't

- No flat white fills, soft gradients, glows or blur in the picture: every light is strokes with black between them (the feathered black behind type is the only soft thing, and it is black).
- No strokes of one width, no blunt ends in the open, no regular ruling over a whole area (it reads as a screen or a barcode), no cross-hatching of the dark.
- No grey: a mass is either black or strokes on black.
- No pure or blue white, no coloured board, no second accent in a frame, no amber on more than two things.
- No cuts, no zooms beyond a slow push, no shake, no bounce, no camera that stops dead.
- No drop shadows, outlines or glows on type, no italic, no type without its quiet room.
- No known pictures: no recreation of a famous illustration, poster, book plate or film still, no real brand, logo or character, no known landmark drawn as itself unless the brief names it.

## Pitfalls

- The moon's halo began with a dark gap at the limb and ended at a hard circle, so the moon looked like a record on a turntable; a ragged edge made it a slice of a tree trunk. The halo now starts just outside the limb, is exactly as bright as the sky's glow at the same distance (`moonGlow`), and its rings break up while the sky's strokes thicken in over them.
- Every ring started with a tapered end at a random angle, which sprinkled the moon and the sun with dark notches like measles. Rings run on past their start by a few pixels (`ringPts`).
- The owl's ear tufts were black triangles with a white outline, then cat's ears; its first breast was a barcode of long vertical strokes and its brows long crossing threads. Tufts are narrow, lean out, have serrated edges and are filled with feathers that stop at different lengths; the breast is rows of short strokes broken by streaks; the brows are short strokes laid along a V.
- Pines were skeletons: a white zigzag down one edge and a white line up the trunk. The rim now fades toward the trunk, and every tier has drooping skirt strokes and needles, brightest at the lit tips.
- The stream bent round the stones inside a hard ellipse, so each stone sat in an eye. The current now parts smoothly (`tanh` above and below the stone, fading away from it) and brightens in its wake.
- Contour strokes on a round stone never stopped: a closed ring kept tracing itself and a block took fifty seconds a frame. Contours on closed shapes are given a `maxLen` of half their girth each way.
- A blurred box behind a heading showed as a black rectangle before its letters were scratched. Quiet rooms follow each line of type, and in the signature they fade in with the letters.
- In the signature the camera's drift pushed the second and third captions off the left edge. Each caption is placed where the frame will be while the camera holds at its place.
- Headlands in the outro reached down to the frame's foot and cut black rectangles into the sea. Distant land stops at the horizon.
- A step number set in Gloock read as a capital I before the caption ("1Im Wald"). Numbers and words are kept apart by a dot.
- The camera's travel in a panorama carried the near trees into the middle of the tall frame, over the moon's path. Tall and square formats travel at half the speed.

## Lineage

Inspired by the Printed Long Take style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
